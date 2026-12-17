import React, { useState } from 'react';
import { Alert } from 'react-native';

import type { LocationCountry, LocationItem } from './locations_page';
import { createLocation } from '../../features/location/location.api';
import LocationForm from './location_form';

interface AddLocationPageProps {
  defaultCountry?: LocationCountry;
  onClose: () => void;
  onSave: (location: LocationItem) => void;
}

export default function AddLocationPage({ defaultCountry = 'morocco', onClose, onSave }: AddLocationPageProps) {
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (city: string, country: LocationCountry) => {
    try {
      setLoading(true);
      const response = await createLocation({
        name: city,
        country: country === 'france' ? 'France' : 'Maroc',
      });

      onSave({
        id: response.data?._id || `LOC-${Date.now()}`,
        city: response.data?.name || city,
        country,
      });
    } catch (error: any) {
      const message =
        error?.response?.data?.message ||
        (error instanceof Error ? error.message : "Erreur lors de l'ajout de la ville.");
      Alert.alert('Erreur', message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <LocationForm
      title="Ajouter une ville"
      subtitle="Nouvelle agence ou point relais"
      submitLabel="Ajouter"
      initialCountry={defaultCountry}
      loading={loading}
      onClose={onClose}
      onSubmit={handleSubmit}
    />
  );
}
