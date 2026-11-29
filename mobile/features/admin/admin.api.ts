import { api } from "../../services/api";

export interface UserItem {
  _id: string;
  name: string;
  email: string;
  role: 'admin' | 'ramasseur';
  isActive: boolean;
  tokenVersion?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface GetUsersResponse {
  data: UserItem[];
}

export interface CreateRamasseurRequest {
  name: string;
  email: string;
  password: string;
}

export interface CreateRamasseurResponse {
  message: string;
  data: UserItem;
}

export interface ToggleUserResponse {
  message: string;
  data: {
    id: string;
    name: string;
    isActive: boolean;
  };
}

export interface SimpleMessageResponse {
  message: string;
}

export const getAllUsers = async (): Promise<UserItem[]> => {
  const response = await api.get<GetUsersResponse>("/admin/users");
  return response.data.data;
};

export const createRamasseur = async (
  data: CreateRamasseurRequest
): Promise<CreateRamasseurResponse> => {
  const response = await api.post<CreateRamasseurResponse>("/admin/users", data);
  return response.data;
};

export const toggleUserStatus = async (
  userId: string
): Promise<ToggleUserResponse> => {
  const response = await api.patch<ToggleUserResponse>(`/admin/users/${userId}/toggle`);
  return response.data;
};

export const forceLogoutUser = async (
  userId: string
): Promise<SimpleMessageResponse> => {
  const response = await api.patch<SimpleMessageResponse>(`/admin/users/${userId}/force-logout`);
  return response.data;
};

export const deleteUser = async (
  userId: string
): Promise<SimpleMessageResponse> => {
  const response = await api.delete<SimpleMessageResponse>(`/admin/users/${userId}`);
  return response.data;
};
