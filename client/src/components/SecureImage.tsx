import { useEffect, useState } from 'react';
import { Skeleton } from '@mantine/core';
import { IconPhotoOff } from '@tabler/icons-react';
import { api } from '../lib/api';

interface SecureImageProps {
  path?: string;
  alt: string;
  className?: string;
  onClick?: () => void;
}

export default function SecureImage({ path, alt, className = '', onClick }: SecureImageProps) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    setUrl(null);
    setFailed(false);
    if (!path) {
      setFailed(true);
      return undefined;
    }
    api.blob(path)
      .then((blob) => {
        if (!active) {
          return;
        }
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => {
        if (active) {
          setFailed(true);
        }
      });
    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [path]);

  if (failed) {
    return (
      <div className={`secure-image-fallback ${className}`.trim()} role="img" aria-label={alt}>
        <IconPhotoOff size={22} stroke={1.5} aria-hidden="true" />
      </div>
    );
  }

  if (!url) {
    return <Skeleton className={className} height="100%" radius="md" />;
  }

  if (onClick) {
    return (
      <button type="button" className={`secure-image-button ${className}`.trim()} onClick={onClick} aria-label={alt}>
        <img src={url} alt={alt} />
      </button>
    );
  }

  return <img src={url} alt={alt} className={className} />;
}
