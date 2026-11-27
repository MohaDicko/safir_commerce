'use client';

import React from 'react';
import Image from 'next/image';

interface SafirLogoProps {
  variant?: 'dark-bg' | 'light-bg';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  collapsed?: boolean;
  showPoweredBy?: boolean;
  showTagline?: boolean;
  subTitle?: 'COMMERCE' | 'CONSULTING' | 'TRANSPORT';
  useOfficialImage?: boolean;
  className?: string;
}

/**
 * Official 3D Faceted Pyramid 'A' Icon of SAFIR
 * Faithfully vectorizes the authentic prism geometry from the Safir Consulting identity:
 * - Top Apex: (50, 4)
 * - Bottom Left: (4, 94)
 * - Bottom Right: (96, 94)
 * - Internal 3D Vertex: (50, 66)
 * - Left facet: Light crystalline blue / silver specular reflection (#D9ECFC -> #9DC8F5)
 * - Right facet: Vivid Electric Corporate Blue (#0072CE)
 * - Bottom facet: Deep Navy Shadow (#093374)
 */
export function SafirPrismA({ size = 32, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="prismLeftFacet" x1="50" y1="4" x2="27" y2="80" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="45%" stopColor="#D2E7FC" />
          <stop offset="100%" stopColor="#87BFF6" />
        </linearGradient>
        <linearGradient id="prismRightFacet" x1="50" y1="4" x2="80" y2="80" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0084EA" />
          <stop offset="100%" stopColor="#0060B6" />
        </linearGradient>
        <linearGradient id="prismBottomFacet" x1="50" y1="66" x2="50" y2="94" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0E3E85" />
          <stop offset="100%" stopColor="#07224E" />
        </linearGradient>
      </defs>

      {/* Left Specular Facet */}
      <polygon
        points="50,6 6,92 50,66"
        fill="url(#prismLeftFacet)"
        stroke="#7FB6EE"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />

      {/* Right Vivid Blue Facet */}
      <polygon
        points="50,6 94,92 50,66"
        fill="url(#prismRightFacet)"
        stroke="#005AA8"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />

      {/* Bottom Isometric Shadow Base Facet */}
      <polygon
        points="6,92 94,92 50,66"
        fill="url(#prismBottomFacet)"
        stroke="#051C42"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function SafirLogo({
  variant = 'dark-bg',
  size = 'sm',
  collapsed = false,
  showPoweredBy = true,
  showTagline = false,
  subTitle = 'COMMERCE',
  useOfficialImage = false,
  className = '',
}: SafirLogoProps) {
  const isLg = size === 'lg' || size === 'xl';
  const isSm = size === 'sm';
  const isDark = variant === 'dark-bg';

  const blueColor = '#0072CE';
  const orangeColor = '#F37021';
  const textColor = isDark ? '#FFFFFF' : '#0A1F44';
  const subTextColor = isDark ? 'rgba(255, 255, 255, 0.72)' : '#4F607A';

  // Collapsed Sidebar Mode
  if (collapsed) {
    return (
      <div
        className="w-10 h-10 rounded-xl bg-[#071B3B] border border-[#133E82] flex items-center justify-center p-1.5 shadow-sm"
        title="Safir Commerce"
      >
        <SafirPrismA size={26} />
      </div>
    );
  }

  // If official raster image is requested
  if (useOfficialImage) {
    return (
      <div className={`inline-flex flex-col select-none ${className}`}>
        <div className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/safir-consulting-logo.jpg"
            alt="Safir Consulting"
            className={`${isLg ? 'h-10' : 'h-7'} w-auto object-contain rounded`}
          />
          {subTitle !== 'CONSULTING' && (
            <div className="flex flex-col justify-center border-l-2 border-[#F37021] pl-2">
              <span
                className={`font-black tracking-tight leading-none ${
                  isLg ? 'text-2xl' : 'text-base'
                }`}
                style={{ color: textColor }}
              >
                {subTitle}
              </span>
            </div>
          )}
        </div>
        {showTagline && (
          <span
            className={`${isLg ? 'text-xs mt-1.5' : 'text-[10px] mt-0.5'} font-medium tracking-wide`}
            style={{ color: subTextColor }}
          >
            De la commande usine au chargement.
          </span>
        )}
      </div>
    );
  }

  // Vector rendering of authentic Safir Consulting logo
  const prismSize = isLg ? 36 : isSm ? 22 : 28;
  const fontSizeSafir = isLg ? 'text-4xl' : isSm ? 'text-[22px]' : 'text-2xl';
  const fontSizeSub = isLg ? 'text-xs' : isSm ? 'text-[9px]' : 'text-[10px]';

  return (
    <div className={`inline-flex flex-col select-none ${className}`}>
      <div className="flex items-center">
        {/* S */}
        <span
          className={`font-black tracking-tighter leading-none ${fontSizeSafir}`}
          style={{ color: blueColor, fontFamily: 'system-ui, sans-serif' }}
        >
          S
        </span>

        {/* 3D Prism A */}
        <div className="mx-0.5 flex items-center justify-center">
          <SafirPrismA size={prismSize} />
        </div>

        {/* F I R */}
        <span
          className={`font-black tracking-tighter leading-none ${fontSizeSafir}`}
          style={{ color: blueColor, fontFamily: 'system-ui, sans-serif' }}
        >
          FIR
        </span>

        {/* Product Module Badge (Commerce) */}
        {subTitle && (
          <div className="ml-2.5 flex items-baseline">
            <span
              className={`font-black tracking-tight leading-none ${
                isLg ? 'text-3xl' : isSm ? 'text-[18px]' : 'text-xl'
              }`}
              style={{ color: textColor }}
            >
              {subTitle.charAt(0) + subTitle.slice(1).toLowerCase()}
            </span>
          </div>
        )}
      </div>

      {/* Bottom Sub-brand line: CONSULTING or Industrial Tag */}
      <div className="flex items-center justify-between gap-1 mt-0.5">
        <span
          className={`font-extrabold uppercase tracking-[0.26em] leading-none ${fontSizeSub}`}
          style={{ color: orangeColor }}
        >
          CONSULTING
        </span>
        {showPoweredBy && (
          <span
            className={`font-bold uppercase tracking-[0.12em] leading-none text-[8px] opacity-75`}
            style={{ color: subTextColor }}
          >
            · B2B SUITE
          </span>
        )}
      </div>

      {showTagline && (
        <span
          className={`${isLg ? 'text-xs mt-2' : 'text-[10px] mt-1'} font-medium tracking-wide`}
          style={{ color: subTextColor }}
        >
          De la commande usine au chargement.
        </span>
      )}
    </div>
  );
}
