import React, { useEffect, useState } from 'react';
import { platformSDKManager } from '../platform/PlatformSDKManager';
import { PlatformSnapshot } from '../platform/types';

interface CrazyBannerProps {
  containerId: string;
  active: boolean;
  className?: string;
}

export const CrazyBanner: React.FC<CrazyBannerProps> = ({
  containerId,
  active,
  className = '',
}) => {
  const [sdk, setSdk] = useState<PlatformSnapshot>(() => platformSDKManager.getSnapshot());
  const [filled, setFilled] = useState(false);

  useEffect(() => platformSDKManager.subscribe(setSdk), []);

  const canShowInEnv = active && sdk.initialized && sdk.bannersAvailable;

  useEffect(() => {
    if (!canShowInEnv) {
      setFilled(false);
      void platformSDKManager.clearBanner(containerId);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      void platformSDKManager
        .requestBanner(containerId, { responsive: true, width: 728, height: 90 })
        .then((ok) => {
          if (!cancelled && ok) setFilled(true);
        });
    }, 120);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      setFilled(false);
      void platformSDKManager.clearBanner(containerId);
    };
  }, [canShowInEnv, containerId]);

  if (!canShowInEnv) {
    return null;
  }

  return (
    <div
      className={`pointer-events-auto flex items-center justify-center overflow-hidden ${
        filled ? 'min-h-[50px] sm:min-h-[90px]' : 'h-[50px] sm:h-[90px]'
      } ${className}`}
    >
      <div
        id={containerId}
        className="flex h-[50px] w-[320px] sm:h-[90px] sm:w-[728px] max-w-full items-center justify-center overflow-hidden rounded-lg"
      />
    </div>
  );
};
