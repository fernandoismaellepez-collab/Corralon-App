'use client';

import React from 'react';
import { ProveedoresProvider } from '@/context/ProveedoresContext';
import { InventarioProvider } from '@/context/InventarioContext';

const InventarioProviderComponent = InventarioProvider as unknown as React.ComponentType<{
  children: React.ReactNode;
}>;

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <InventarioProviderComponent>
      <ProveedoresProvider>
        {children}
      </ProveedoresProvider>
    </InventarioProviderComponent>
  );
}