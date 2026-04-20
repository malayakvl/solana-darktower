'use client';

import React, { FC, ReactNode, useMemo } from 'react';
import { ConnectionProvider, WalletProvider, useWallet } from '@solana/wallet-adapter-react';
import { WalletModalProvider } from '@solana/wallet-adapter-react-ui';
import {
  PhantomWalletAdapter,
  SolflareWalletAdapter,
} from '@solana/wallet-adapter-wallets';

import '@solana/wallet-adapter-react-ui/styles.css';

interface Props {
  children: ReactNode;
}

const RPC_ENDPOINT = 'https://solspy.org/api/rpc-proxy';
const ALLOWED_NAMES = ['Phantom', 'Solflare', 'Backpack'];

export const WalletContextProvider: FC<Props> = ({ children }) => {
  // 1. Инициализируем только нужные адаптеры
  const adapters = useMemo(
    () => [
      new PhantomWalletAdapter(),
      new SolflareWalletAdapter(),
    ],
    []
  );

  return (
    <ConnectionProvider endpoint={RPC_ENDPOINT}>
      <WalletProvider
        wallets={adapters}
        autoConnect={false}
      >
        {/* Обертка-фильтр, которую мы создадим ниже, 
           чтобы "вырезать" лишнее на лету 
        */}
        <WalletFilterWrapper>
          <WalletModalProvider>
            {children}
          </WalletModalProvider>
        </WalletFilterWrapper>
      </WalletProvider>
    </ConnectionProvider>
  );
};

// Вспомогательный компонент для фильтрации
const WalletFilterWrapper: FC<{ children: ReactNode }> = ({ children }) => {
  const { wallets } = useWallet();

  // Фильтруем кошельки: оставляем только те, что в ALLOWED_NAMES
  const filteredWallets = useMemo(() => {
    return wallets.filter((wallet) =>
      ALLOWED_NAMES.some(name => wallet.adapter.name.includes(name))
    );
  }, [wallets]);

  // Магия: мы подменяем свойство wallets в контексте на лету
  return (
    <React.Fragment>
      {React.Children.map(children, (child) => {
        if (React.isValidElement(child)) {
          // Мы заставляем ModalProvider думать, что кошельков меньше
          return React.cloneElement(child as any, { wallets: filteredWallets });
        }
        return child;
      })}
    </React.Fragment>
  );
};