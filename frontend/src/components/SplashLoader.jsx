import React, { memo } from 'react';
import { Brain } from 'lucide-react';

const SplashLoader = memo(function SplashLoader({ subtitle = 'PREPARING YOUR CARE SPACE...' }) {
  return (
    <div className="splash-backdrop">
      <div className="splash-square sq-1" />
      <div className="splash-square sq-2" />
      <div className="splash-square sq-3" />
      <div className="splash-square sq-4" />

      <div className="splash-card">
        <div className="splash-ring">
          <img src="/logo.jpg" alt="AitaCare NER" style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover' }} />
        </div>
        <h2 style={{ margin: '14px 0 4px', fontSize: '1.35rem', letterSpacing: '-0.02em' }}>
          AitaCare NER
        </h2>
        <p style={{ margin: '0 0 18px', fontSize: '0.72rem', letterSpacing: '0.16em', color: 'var(--muted)', fontWeight: 700 }}>
          CONNECT • REMEMBER • THRIVE
        </p>
        <div className="splash-bar-track">
          <div className="splash-bar-fill" />
        </div>
        <p style={{ margin: '12px 0 0', fontSize: '0.72rem', letterSpacing: '0.12em', color: 'var(--muted)' }}>
          {subtitle}
        </p>
      </div>
    </div>
  );
});

export default SplashLoader;
