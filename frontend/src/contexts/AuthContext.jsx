import axios from "axios";
import httpStatus from "http-status";
import { createContext, useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import server from "../environment";

export const AuthContext = createContext({});

export const apiClient = axios.create({
    baseURL: server,
    timeout: 10000
});

apiClient.interceptors.request.use((config) => {
    const token = localStorage.getItem("token");
    if (token) {
        config.headers = config.headers || {};
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

export const AuthProvider = ({ children }) => {
    const [userData, setUserData] = useState(null);
    const [authLoading, setAuthLoading] = useState(true);

    const navigate = useNavigate();

    const clearSession = useCallback(() => {
        localStorage.removeItem("token");
        setUserData(null);
    }, []);

    const verifySession = useCallback(async () => {
        const token = localStorage.getItem("token");
        if (!token) {
            setUserData(null);
            setAuthLoading(false);
            return null;
        }

        try {
            const response = await apiClient.get("/api/v1/users/me");
            setUserData(response.data.user);
            return response.data.user;
        } catch (err) {
            clearSession();
            return null;
        } finally {
            setAuthLoading(false);
        }
    }, [clearSession]);

    useEffect(() => {
        const responseInterceptor = apiClient.interceptors.response.use(
            (response) => response,
            (error) => {
                if (error?.response?.status === httpStatus.UNAUTHORIZED && !error.config?.url?.includes("/login")) {
                    clearSession();
                }
                return Promise.reject(error);
            }
        );

        verifySession();

        return () => {
            apiClient.interceptors.response.eject(responseInterceptor);
        };
    }, [clearSession, verifySession]);

    const handleRegister = useCallback(async (name, username, password) => {
        const response = await apiClient.post("/api/v1/users/register", {
            name,
            username,
            password
        });
        return response.data.message;
    }, []);

    const handleLogin = useCallback(async (username, password, redirectTo = "/home") => {
        const response = await apiClient.post("/api/v1/users/login", {
            username,
            password
        });

        if (response.status === httpStatus.OK && response.data?.token) {
            localStorage.setItem("token", response.data.token);
            setUserData(response.data.user);
            navigate(redirectTo, { replace: true });
        }
        return response.data;
    }, [navigate]);

    const handleLogout = useCallback(async () => {
        try {
            if (localStorage.getItem("token")) {
                await apiClient.post("/api/v1/users/logout");
            }
        } catch (err) {
            // Token may already be expired/revoked on server; clear client state anyway
        } finally {
            clearSession();
            navigate("/auth", { replace: true });
        }
    }, [clearSession, navigate]);

    const getHistoryOfUser = useCallback(async () => {
        const response = await apiClient.get("/api/v1/users/get_all_activity");
        return response.data;
    }, []);

    const addToUserHistory = useCallback(async (meetingCode) => {
        const response = await apiClient.post("/api/v1/users/add_to_activity", {
            meeting_code: meetingCode
        });
        return response.data;
    }, []);

    const createMeetingRoom = useCallback(async (options = {}) => {
        const response = await apiClient.post("/api/v1/meetings", options);
        return response.data;
    }, []);

    const getMeetingRoomInfo = useCallback(async (meetingCode) => {
        const response = await apiClient.get(`/api/v1/meetings/${encodeURIComponent(meetingCode)}`);
        return response.data;
    }, []);

    const getAiStatus = useCallback(async () => {
        const response = await apiClient.get("/api/v1/ai/status");
        return response.data;
    }, []);

    const getMeetingNotes = useCallback(async (meetingCode) => {
        const response = await apiClient.get(`/api/v1/ai/meetings/${encodeURIComponent(meetingCode)}/notes`);
        return response.data;
    }, []);

    const summarizeMeeting = useCallback(async (meetingCode) => {
        const response = await apiClient.post(
            `/api/v1/ai/meetings/${encodeURIComponent(meetingCode)}/summarize`,
            {},
            { timeout: 30000 }
        );
        return response.data;
    }, []);

    const askMeetingCopilot = useCallback(async (meetingCode, question) => {
        const response = await apiClient.post(
            `/api/v1/ai/meetings/${encodeURIComponent(meetingCode)}/ask`,
            { question },
            { timeout: 30000 }
        );
        return response.data;
    }, []);

    const data = useMemo(() => ({
        userData,
        setUserData,
        authLoading,
        verifySession,
        addToUserHistory,
        getHistoryOfUser,
        handleRegister,
        handleLogin,
        handleLogout,
        createMeetingRoom,
        getMeetingRoomInfo,
        getAiStatus,
        getMeetingNotes,
        summarizeMeeting,
        askMeetingCopilot
    }), [
        userData,
        authLoading,
        verifySession,
        addToUserHistory,
        getHistoryOfUser,
        handleRegister,
        handleLogin,
        handleLogout,
        createMeetingRoom,
        getMeetingRoomInfo,
        getAiStatus,
        getMeetingNotes,
        summarizeMeeting,
        askMeetingCopilot
    ]);

    return (
        <AuthContext.Provider value={data}>
            {children}
        </AuthContext.Provider>
    );
};
