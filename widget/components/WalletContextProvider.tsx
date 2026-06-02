'use client';

import React, { FC, ReactNode, useMemo } from 'react';
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react';
import { WalletModalProvider } from '@solana/wallet-adapter-react-ui';

import {
    PhantomWalletAdapter,
    SolflareWalletAdapter,
} from '@solana/wallet-adapter-wallets';
// @ts-ignore - Backpack adapter is deprecated but still installed
import { BackpackWalletAdapter } from '@solana/wallet-adapter-backpack';

interface Props {
    children: ReactNode;
}

// const RPC_ENDPOINT = 'http://103.167.235.81/api/rpc-proxy';
const RPC_ENDPOINT = 'https://solspy.org/api/rpc-proxy';

export const WalletContextProvider: FC<Props> = ({ children }) => {
    const wallets = useMemo(
        () => [
            new PhantomWalletAdapter(),
            new SolflareWalletAdapter(),
            new BackpackWalletAdapter(),
        ],
        []
    );

    return (
        <ConnectionProvider endpoint={RPC_ENDPOINT}>
            <WalletProvider wallets={wallets} autoConnect={false}>
                <WalletModalProvider>{children}</WalletModalProvider>
            </WalletProvider>
        </ConnectionProvider>
    );
};