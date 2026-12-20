import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { io as createClient } from "socket.io-client";

process.env.JWT_SECRET = "test-suite-super-secret-jwt-key-123456";
process.env.JWT_EXPIRES_IN = "1h";
process.env.DISABLE_RATE_LIMIT = "true";
process.env.PORT = "0";

const TEST_DB_URI = "mongodb://127.0.0.1:27017/zoom_app_test_suite";

const { createAppServer } = await import("../src/app.js");
const { setAiProviderForTest } = await import("../src/services/ai.service.js");

let server;
let baseUrl;

const api = async (path, { method = "GET", token = null, body = null, headers: extraHeaders = {} } = {}) => {
    const headers = { ...extraHeaders };
    if (body !== null && typeof body !== "string") headers["Content-Type"] = "application/json";
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(`${baseUrl}${path}`, {
        method,
        headers,
        body: body !== null ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined
    });
    const text = await res.text();
    let data = null;
    try {
        data = JSON.parse(text);
    } catch {
        data = text;
    }
    return { status: res.status, data, contentType: res.headers.get("content-type") || "" };
};

const connectSocket = (token = null) =>
    new Promise((resolve, reject) => {
        const socket = createClient(baseUrl, {
            transports: ["websocket"],
            reconnection: false,
            auth: token ? { token } : {}
        });
        socket.once("connect", () => resolve(socket));
        socket.once("connect_error", (err) => reject(err));
    });

const waitForEvent = (socket, event, timeoutMs = 4000) =>
    new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`Timeout waiting for ${event}`)), timeoutMs);
        socket.once(event, (...args) => {
            clearTimeout(timer);
            resolve(args.length <= 1 ? args[0] : args);
        });
    });

describe("Authentication, Session Revocation, Error Handling & Room Authorization", () => {
    let tokenA;
    let tokenA2;
    let tokenB;

    before(async () => {
        await mongoose.connect(TEST_DB_URI);
        await mongoose.connection.dropDatabase();
        const created = createAppServer();
        server = created.server;
        await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
    });

    after(async () => {
        if (server) {
            await new Promise((resolve) => server.close(resolve));
        }
        await mongoose.connection.dropDatabase();
        await mongoose.disconnect();
    });

    test("Health check reports database connected", async () => {
        const res = await api("/api/v1/health");
        assert.equal(res.status, 200);
        assert.equal(res.data.status, "ok");
        assert.equal(res.data.database, "connected");
    });

    test("Express error middleware returns clean JSON for malformed JSON, oversized body, and disallowed CORS", async () => {
        const badJson = await api("/api/v1/users/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: "{not-valid-json"
        });
        assert.equal(badJson.status, 400);
        assert.match(badJson.contentType, /application\/json/);
        assert.equal(badJson.data.message, "Invalid JSON payload");

        const oversized = await api("/api/v1/users/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username: "alice", password: "x".repeat(50 * 1024) })
        });
        assert.equal(oversized.status, 413);
        assert.match(oversized.contentType, /application\/json/);

        const blockedOrigin = await api("/api/v1/health", {
            headers: { Origin: "https://evil.example.com" }
        });
        assert.equal(blockedOrigin.status, 403);
        assert.match(blockedOrigin.contentType, /application\/json/);
    });

    test("Registration enforces strict validation, bcrypt 72-byte limit, and 409 conflict", async () => {
        const bad = await api("/api/v1/users/register", {
            method: "POST",
            body: { name: "A", username: "ab", password: "123" }
        });
        assert.equal(bad.status, 400);

        const blankPassword = await api("/api/v1/users/register", {
            method: "POST",
            body: { name: "Valid Name", username: "valid_user", password: "      " }
        });
        assert.equal(blankPassword.status, 400);

        const longPassword = await api("/api/v1/users/register", {
            method: "POST",
            body: { name: "Valid Name", username: "valid_user", password: "a".repeat(73) }
        });
        assert.equal(longPassword.status, 400);

        const regA = await api("/api/v1/users/register", {
            method: "POST",
            body: { name: "Alice Tester", username: "Alice_01", password: "password123" }
        });
        assert.equal(regA.status, 201);
        assert.equal(regA.data.user.username, "alice_01");
        assert.equal(regA.data.user.password, undefined);

        const dup = await api("/api/v1/users/register", {
            method: "POST",
            body: { name: "Alice Duplicate", username: "alice_01", password: "password123" }
        });
        assert.equal(dup.status, 409);

        const regB = await api("/api/v1/users/register", {
            method: "POST",
            body: { name: "Bob Tester", username: "bob_02", password: "password456" }
        });
        assert.equal(regB.status, 201);
    });

    test("Login prevents username enumeration and handles concurrent logins cleanly", async () => {
        const missingUser = await api("/api/v1/users/login", {
            method: "POST",
            body: { username: "nobody_here", password: "password123" }
        });
        const wrongPass = await api("/api/v1/users/login", {
            method: "POST",
            body: { username: "alice_01", password: "wrongpassword" }
        });
        assert.equal(missingUser.status, 401);
        assert.equal(wrongPass.status, 401);
        assert.equal(missingUser.data.message, wrongPass.data.message);

        // Concurrent logins for the same user must succeed without VersionError
        const concurrentLogins = await Promise.all(
            Array.from({ length: 5 }, () =>
                api("/api/v1/users/login", {
                    method: "POST",
                    body: { username: "ALICE_01", password: "password123" }
                })
            )
        );
        for (const res of concurrentLogins) {
            assert.equal(res.status, 200);
            assert.ok(res.data.token);
        }
        tokenA = concurrentLogins[0].data.token;
        tokenA2 = concurrentLogins[1].data.token;

        const loginB = await api("/api/v1/users/login", {
            method: "POST",
            body: { username: "bob_02", password: "password456" }
        });
        assert.equal(loginB.status, 200);
        tokenB = loginB.data.token;
    });

    test("Protected routes block unauthenticated, forged, and query-param tokens", async () => {
        const noAuth = await api("/api/v1/users/get_all_activity");
        assert.equal(noAuth.status, 401);

        const queryOnly = await api(`/api/v1/users/get_all_activity?token=${tokenA}`);
        assert.equal(queryOnly.status, 401);

        const nullTokenBody = await api("/api/v1/users/add_to_activity", {
            method: "POST",
            body: { token: null, meeting_code: "hijack-room" }
        });
        assert.equal(nullTokenBody.status, 401);

        const forged = await api("/api/v1/users/me", { token: "forged.jwt.token" });
        assert.equal(forged.status, 401);

        const meA = await api("/api/v1/users/me", { token: tokenA });
        assert.equal(meA.status, 200);
        assert.equal(meA.data.user.username, "alice_01");
    });

    test("User activity history is isolated per authenticated user", async () => {
        const addA = await api("/api/v1/users/add_to_activity", {
            method: "POST",
            token: tokenA,
            body: { meeting_code: "alice-room-1" }
        });
        assert.equal(addA.status, 201);

        const histA = await api("/api/v1/users/get_all_activity", { token: tokenA });
        const histB = await api("/api/v1/users/get_all_activity", { token: tokenB });
        assert.equal(histA.status, 200);
        assert.equal(histB.status, 200);
        assert.equal(histA.data.length, 1);
        assert.equal(histA.data[0].meetingCode, "alice-room-1");
        assert.equal(histB.data.length, 0);
    });

    test("Server-side logout revokes specific session while preserving sibling sessions", async () => {
        const logoutRes = await api("/api/v1/users/logout", {
            method: "POST",
            token: tokenA
        });
        assert.equal(logoutRes.status, 200);

        const revokedCheck = await api("/api/v1/users/me", { token: tokenA });
        assert.equal(revokedCheck.status, 401);

        const secondSessionCheck = await api("/api/v1/users/me", { token: tokenA2 });
        assert.equal(secondSessionCheck.status, 200);

        await assert.rejects(() => connectSocket(tokenA), /Unauthorized/);
    });

    test("Room passcodes, REST settings sync, Socket.IO auth, Host controls & live session revocation work end-to-end", async () => {
        const shortPasscode = await api("/api/v1/meetings", {
            method: "POST",
            token: tokenA2,
            body: { title: "Bad Pass", passcode: "12" }
        });
        assert.equal(shortPasscode.status, 400);

        const badCodePatch = await api("/api/v1/meetings/!!invalid!!/settings", {
            method: "PATCH",
            token: tokenA2,
            body: { isLocked: true }
        });
        assert.equal(badCodePatch.status, 400);

        const createdRoom = await api("/api/v1/meetings", {
            method: "POST",
            token: tokenA2,
            body: {
                title: "Capstone Review",
                allowGuests: false,
                passcode: "pass123"
            }
        });
        assert.equal(createdRoom.status, 201);
        const roomCode = createdRoom.data.meetingCode;
        assert.equal(createdRoom.data.isHost, true);
        assert.equal(createdRoom.data.requiresPasscode, true);

        const nonHostPatch = await api(`/api/v1/meetings/${roomCode}/settings`, {
            method: "PATCH",
            token: tokenB,
            body: { isLocked: true }
        });
        assert.equal(nonHostPatch.status, 403);

        // Guest rejected when allowGuests is false
        const guestSocket = await connectSocket(null);
        const guestErrPromise = waitForEvent(guestSocket, "join-error");
        guestSocket.emit("join-call", { roomCode, displayName: "Intruder" });
        const guestErr = await guestErrPromise;
        assert.equal(guestErr.code, "AUTH_REQUIRED");
        guestSocket.disconnect();

        // Signed-in Bob rejected with wrong passcode
        const bobSocket = await connectSocket(tokenB);
        const wrongPassPromise = waitForEvent(bobSocket, "join-error");
        bobSocket.emit("join-call", { roomCode, displayName: "Bob", passcode: "wrong" });
        const wrongPassErr = await wrongPassPromise;
        assert.equal(wrongPassErr.code, "INVALID_PASSCODE");

        // Host Alice joins without passcode
        const aliceSocket = await connectSocket(tokenA2);
        const aliceJoinedPromise = waitForEvent(aliceSocket, "room-joined");
        aliceSocket.emit("join-call", { roomCode, displayName: "Alice" });
        const aliceJoined = await aliceJoinedPromise;
        assert.equal(aliceJoined.isHost, true);

        // Bob joins with correct passcode
        const bobJoinedPromise = waitForEvent(bobSocket, "room-joined");
        bobSocket.emit("join-call", { roomCode, displayName: "Bob", passcode: "pass123" });
        const bobJoined = await bobJoinedPromise;
        assert.equal(bobJoined.isHost, false);

        // Non-host Bob cannot lock room
        const bobAuthErrPromise = waitForEvent(bobSocket, "room-error");
        bobSocket.emit("toggle-room-lock");
        const bobAuthErr = await bobAuthErrPromise;
        assert.match(bobAuthErr.message, /host/i);

        // REST PATCH syncs lock state immediately over Socket.IO
        const restLockBroadcast = waitForEvent(bobSocket, "room-lock-updated");
        const restLockRes = await api(`/api/v1/meetings/${roomCode}/settings`, {
            method: "PATCH",
            token: tokenA2,
            body: { isLocked: true }
        });
        assert.equal(restLockRes.status, 200);
        const lockPayload = await restLockBroadcast;
        assert.equal(lockPayload.isLocked, true);

        // Chat enforces server identity (sender matches verified displayName)
        const chatReceived = waitForEvent(aliceSocket, "chat-message");
        bobSocket.emit("chat-message", "Hello host!");
        const [, chatSender] = await chatReceived;
        assert.equal(chatSender, "Bob");

        // Host kicks Bob
        const bobKicked = waitForEvent(bobSocket, "kicked-from-call");
        aliceSocket.emit("kick-participant", bobSocket.id);
        await bobKicked;

        // If Alice executes logout_all, her open Socket.IO connection loses host moderation powers
        const logoutAllRes = await api("/api/v1/users/logout_all", {
            method: "POST",
            token: tokenA2
        });
        assert.equal(logoutAllRes.status, 200);

        const revokedHostErr = waitForEvent(aliceSocket, "room-error");
        aliceSocket.emit("toggle-room-lock");
        const revokedMsg = await revokedHostErr;
        assert.match(revokedMsg.message, /revoked/i);

        bobSocket.disconnect();
        aliceSocket.disconnect();
    });

    test("Waiting room queues non-hosts, enforces Host admit/decline, and syncs participant media state", async () => {
        const loginA = await api("/api/v1/users/login", {
            method: "POST",
            body: { username: "alice_01", password: "password123" }
        });
        assert.equal(loginA.status, 200);
        const hostToken = loginA.data.token;

        const roomRes = await api("/api/v1/meetings", {
            method: "POST",
            token: hostToken,
            body: { title: "Board Waiting Room", allowGuests: true, waitingRoom: true }
        });
        assert.equal(roomRes.status, 201);
        assert.equal(roomRes.data.waitingRoom, true);
        const roomCode = roomRes.data.meetingCode;

        const hostSocket = await connectSocket(hostToken);
        const hostJoinedP = waitForEvent(hostSocket, "room-joined");
        hostSocket.emit("join-call", {
            roomCode,
            displayName: "Alice",
            audioEnabled: true,
            videoEnabled: true
        });
        const hostJoined = await hostJoinedP;
        assert.equal(hostJoined.isHost, true);
        assert.equal(hostJoined.waitingRoom, true);

        // Guest 1 enters waiting room
        const guest1 = await connectSocket(null);
        const g1WaitingP = waitForEvent(guest1, "waiting-for-host");
        const hostQueue1P = waitForEvent(hostSocket, "waiting-queue-updated");
        guest1.emit("join-call", { roomCode, displayName: "Blocked Guest" });
        await g1WaitingP;
        const queue1 = await hostQueue1P;
        assert.equal(queue1.length, 1);
        assert.equal(queue1[0].displayName, "Blocked Guest");

        // Signed-in Bob enters waiting room; Bob cannot admit himself
        const bobSocket = await connectSocket(tokenB);
        const bobWaitingP = waitForEvent(bobSocket, "waiting-for-host");
        const hostQueue2P = waitForEvent(hostSocket, "waiting-queue-updated");
        bobSocket.emit("join-call", {
            roomCode,
            displayName: "Bob",
            audioEnabled: false,
            videoEnabled: false
        });
        await bobWaitingP;
        const queue2 = await hostQueue2P;
        assert.equal(queue2.length, 2);

        const nonHostAdmitErrP = waitForEvent(bobSocket, "room-error");
        bobSocket.emit("admit-participant", bobSocket.id);
        await nonHostAdmitErrP;

        // Host declines Guest 1
        const g1DeclinedP = waitForEvent(guest1, "join-error");
        hostSocket.emit("decline-participant", guest1.id);
        const g1Declined = await g1DeclinedP;
        assert.equal(g1Declined.code, "HOST_DECLINED");

        // Host admits Bob
        const bobAdmittedP = waitForEvent(bobSocket, "room-joined");
        hostSocket.emit("admit-participant", bobSocket.id);
        const bobJoined = await bobAdmittedP;
        assert.equal(bobJoined.isHost, false);

        // Bob toggles media state -> Alice sees participant-media-updated
        const mediaUpdatedP = waitForEvent(hostSocket, "participant-media-updated");
        bobSocket.emit("media-state", { audioEnabled: true, videoEnabled: true, isScreenSharing: false });
        const mediaEvt = await mediaUpdatedP;
        assert.equal(mediaEvt.socketId, bobSocket.id);
        assert.equal(mediaEvt.audioEnabled, true);
        assert.equal(mediaEvt.videoEnabled, true);

        guest1.disconnect();
        bobSocket.disconnect();
        hostSocket.disconnect();
    });

    test("AI Meeting Notes, Transcript persistence, Copilot Q&A, and room authorization work end-to-end", async () => {
        const statusRes = await api("/api/v1/ai/status");
        assert.equal(statusRes.status, 200);
        assert.equal(typeof statusRes.data.configured, "boolean");

        // Register a 3rd user Charlie who is NOT part of the meeting
        const regC = await api("/api/v1/users/register", {
            method: "POST",
            body: { name: "Charlie Outsider", username: "charlie_03", password: "password789" }
        });
        assert.equal(regC.status, 201);
        const loginC = await api("/api/v1/users/login", {
            method: "POST",
            body: { username: "charlie_03", password: "password789" }
        });
        assert.equal(loginC.status, 200);
        const tokenC = loginC.data.token;

        const loginA = await api("/api/v1/users/login", {
            method: "POST",
            body: { username: "alice_01", password: "password123" }
        });
        const hostToken = loginA.data.token;

        const roomRes = await api("/api/v1/meetings", {
            method: "POST",
            token: hostToken,
            body: { title: "AI Architecture Sync", allowGuests: true }
        });
        assert.equal(roomRes.status, 201);
        const roomCode = roomRes.data.meetingCode;

        const aliceSocket = await connectSocket(hostToken);
        const aliceJoinedP = waitForEvent(aliceSocket, "room-joined");
        aliceSocket.emit("join-call", { roomCode, displayName: "Alice" });
        await aliceJoinedP;

        const bobSocket = await connectSocket(tokenB);
        const bobJoinedP = waitForEvent(bobSocket, "room-joined");
        bobSocket.emit("join-call", { roomCode, displayName: "Bob" });
        await bobJoinedP;

        // Capture live speech transcript + chat message
        const transcriptBroadcastP = waitForEvent(bobSocket, "transcript-updated");
        aliceSocket.emit("transcript-entry", { text: "Let us finalize the Render deployment by Friday." });
        const transcriptEvt = await transcriptBroadcastP;
        assert.equal(transcriptEvt.speaker, "Alice");

        const chatP = waitForEvent(aliceSocket, "chat-message");
        bobSocket.emit("chat-message", "I will configure the TURN server credentials tomorrow.");
        await chatP;

        // Allow async Mongo persistence tick
        await new Promise((r) => setTimeout(r, 120));

        // Unauthenticated user cannot read or ask AI
        const unauthNotes = await api(`/api/v1/ai/meetings/${roomCode}/notes`);
        assert.equal(unauthNotes.status, 401);

        // Outsider Charlie (not in meeting) gets 403 Forbidden
        const outsiderNotes = await api(`/api/v1/ai/meetings/${roomCode}/notes`, { token: tokenC });
        assert.equal(outsiderNotes.status, 403);

        // Participant Bob can read captured transcript
        const bobNotes = await api(`/api/v1/ai/meetings/${roomCode}/notes`, { token: tokenB });
        assert.equal(bobNotes.status, 200);
        assert.ok(bobNotes.data.transcript.length >= 2);

        // Inject deterministic AI double to test summary persistence & Copilot Q&A
        setAiProviderForTest({
            generateMeetingBrief: async ({ title, transcript }) => {
                assert.equal(title, "AI Architecture Sync");
                assert.ok(transcript.length >= 2);
                return {
                    overview: "Team aligned on finalizing Render deployment and TURN server setup.",
                    keyDecisions: ["Finalize Render deployment by Friday"],
                    actionItems: [{ owner: "Bob", task: "Configure TURN server credentials", priority: "High" }],
                    topics: ["Deployment", "WebRTC"],
                    model: "gemini-3.8-flash"
                };
            },
            askMeetingCopilot: async ({ question }) => ({
                answer: `Bob agreed to configure TURN server credentials tomorrow regarding: ${question}`,
                model: "gemini-3.8-flash"
            })
        });

        try {
            const sumRes = await api(`/api/v1/ai/meetings/${roomCode}/summarize`, {
                method: "POST",
                token: hostToken
            });
            assert.equal(sumRes.status, 200);
            assert.equal(sumRes.data.aiSummary.actionItems[0].owner, "Bob");

            // Saved summary persists in MongoDB for participants
            const savedNotes = await api(`/api/v1/ai/meetings/${roomCode}/notes`, { token: tokenB });
            assert.equal(savedNotes.status, 200);
            assert.equal(savedNotes.data.aiSummary.keyDecisions[0], "Finalize Render deployment by Friday");

            // Copilot Q&A works for Bob and blocks Charlie
            const badAsk = await api(`/api/v1/ai/meetings/${roomCode}/ask`, {
                method: "POST",
                token: tokenB,
                body: { question: " " }
            });
            assert.equal(badAsk.status, 400);

            const outsiderAsk = await api(`/api/v1/ai/meetings/${roomCode}/ask`, {
                method: "POST",
                token: tokenC,
                body: { question: "What did they decide?" }
            });
            assert.equal(outsiderAsk.status, 403);

            const bobAsk = await api(`/api/v1/ai/meetings/${roomCode}/ask`, {
                method: "POST",
                token: tokenB,
                body: { question: "Who is configuring TURN?" }
            });
            assert.equal(bobAsk.status, 200);
            assert.match(bobAsk.data.answer, /TURN server credentials/);
        } finally {
            setAiProviderForTest(null);
        }

        bobSocket.disconnect();
        aliceSocket.disconnect();
    });
});
