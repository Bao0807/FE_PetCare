'use client';

import { useCallback, useState } from 'react';

interface GeoCoords {
  lat: number;
  lng: number;
}

export function useGeolocation() {
  const [coords, setCoords] = useState<GeoCoords | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requestLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setError('Trình duyệt không hỗ trợ định vị GPS.');
      return;
    }

    setLoading(true);
    setError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
        setLoading(false);
      },
      () => {
        setError('Không thể lấy vị trí hiện tại. Bạn có thể chọn trực tiếp chi nhánh bên dưới.');
        setLoading(false);
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  }, []);

  return { coords, loading, error, requestLocation };
}
