/**
 * useHolographicBackground.js — React hook
 * 
 * Usage:
 *   import { useHolographicBackground } from './useHolographicBackground';
 * 
 *   function App() {
 *     const bgRef = useHolographicBackground({
 *       speed: 1.0,
 *       intensity: 1.0,
 *       interactive: true,
 *     });
 * 
 *     return (
 *       <div style={{ position: 'relative', width: '100vw', height: '100vh' }}>
 *         <div ref={bgRef} style={{ position: 'absolute', inset: 0, zIndex: 0 }} />
 *         <div style={{ position: 'relative', zIndex: 1 }}>
 *           <h1>Your content here</h1>
 *         </div>
 *       </div>
 *     );
 *   }
 * 
 * NOTE: Requires Three.js and HolographicBackground.js to be loaded.
 *       npm install three
 *       Then import '../HolographicBackground.js'
 */

import { useRef, useEffect } from 'react';
// import HolographicBackground from './HolographicBackground';

export function useHolographicBackground(options = {}) {
  const containerRef = useRef(null);
  const bgRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current) return;

    // Create the background
    bgRef.current = new HolographicBackground(containerRef.current, options);

    // Cleanup on unmount
    return () => {
      if (bgRef.current) {
        bgRef.current.destroy();
        bgRef.current = null;
      }
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return containerRef;
}

/**
 * HolographicBg — React component version
 * 
 * <HolographicBg speed={1.2} interactive className="my-bg" />
 */
export function HolographicBg({ 
  speed = 1.0, 
  intensity = 1.0, 
  saturation = 1.38,
  interactive = false,
  showIcons = true,
  className = '',
  style = {},
  children 
}) {
  const containerRef = useRef(null);
  const bgRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current) return;
    bgRef.current = new HolographicBackground(containerRef.current, {
      speed, intensity, saturation, interactive,
    });
    bgRef.current.showIcons(showIcons);
    return () => bgRef.current?.destroy();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Update options reactively
  useEffect(() => {
    bgRef.current?.setOptions({ speed, intensity, saturation });
  }, [speed, intensity, saturation]);

  useEffect(() => {
    bgRef.current?.showIcons(showIcons);
  }, [showIcons]);

  return (
    <div 
      ref={containerRef} 
      className={className}
      style={{ position: 'relative', ...style }}
    >
      {children && (
        <div style={{ position: 'relative', zIndex: 1 }}>
          {children}
        </div>
      )}
    </div>
  );
}
