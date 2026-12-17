import React, { useState } from 'react';
import { Alert } from 'react-native';

import type { LocationCountry, LocationItem } from './locations_page';
import { updateLocation } from '../../features/location/location.api';
import LocationForm from './location_form';

interface EditLocationPageProps {
  location: LocationItem;
  onClose: () => void;
  onSave: (location: LocationItem, originalId?: string) => void;
}

export default function EditLocationPage({ location, onClose, onSave }: EditLocationPageProps) {
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (city: string, country: LocationCountry) => {
    try {
      setLoading(true);
      const response = await updateLocation(location.id, {
        name: city,
        country: country === 'france' ? 'France' : 'Maroc',
      });

      onSave(
        {
          id: response.data?._id || location.id,
          city: response.data?.name || city,
          country,
        },
        location.id
      );
    } catch (error: any) {
      const message =
        error?.response?.data?.message ||
        (error instanceof Error ? error.message : 'Erreur lors de la modification de la ville.');
      Alert.alert('Erreur', message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <LocationForm
      title="Modifier la ville"
      subtitle={location.city}
      submitLabel="Enregistrer"
      initialCity={location.city}
      initialCountry={location.country}
      loading={loading}
      onClose={onClose}
      onSubmit={handleSubmit}
    />
  );
}
