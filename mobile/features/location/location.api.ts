import { api } from "../../services/api";

export interface BackendLocation {
  _id: string;
  name: string;
  country: 'Maroc' | 'France';
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface GetLocationsResponse {
  data: BackendLocation[];
}

export interface CreateLocationRequest {
  name: string;
  country: 'Maroc' | 'France';
}

export interface CreateLocationResponse {
  message: string;
  data: BackendLocation;
}

export interface DeleteLocationResponse {
  message: string;
}

export const getLocations = async (country: 'Maroc' | 'France' = 'Maroc'): Promise<BackendLocation[]> => {
  const response = await api.get<GetLocationsResponse>(`/locations/list?country=${encodeURIComponent(country)}`);
  return response.data.data;
};

export const createLocation = async (data: CreateLocationRequest): Promise<CreateLocationResponse> => {
  const response = await api.post<CreateLocationResponse>('/locations/create', data);
  return response.data;
};

export const deleteLocation = async (id: string): Promise<DeleteLocationResponse> => {
  const response = await api.delete<DeleteLocationResponse>(`/locations/delete/${id}`);
  return response.data;
};

export const updateLocation = async (
  id: string,
  data: CreateLocationRequest
): Promise<CreateLocationResponse> => {
  try {
    const response = await api.put<CreateLocationResponse>(`/locations/update/${id}`, data);
    return response.data;
  } catch (error: any) {
    if (error?.response?.status === 404 || error?.response?.status === 405) {
      await deleteLocation(id);
      return await createLocation(data);
    }
    throw error;
  }
};
