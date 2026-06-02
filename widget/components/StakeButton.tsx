'use client';

import React, { useState, useEffect } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { StakePopup } from './StakePopup';
import { GlobalWalletState } from '../types';

interface StakeButtonProps {
  className?: string;
  onClick?: () => void;
}

export const StakeButton = ({ className, onClick }: StakeButtonProps) => {
  const wallet = useWallet(); // adapter
  const [isPopupOpen, setIsPopupOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [globalState, setGlobalState] = useState<GlobalWalletState>({
    connected: false,
    publicKey: null,
    walletName: null,
  });
  const hasWallet = wallet.connected && wallet.publicKey
    || globalState.connected && globalState.publicKey;

  // Подписка на глобальный state
  useEffect(() => {
    if (window.subscribeToGlobalWalletState) {
      const unsub = window.subscribeToGlobalWalletState(setGlobalState);
      if (window.globalWalletState) {
        setGlobalState(window.globalWalletState);
      }
      return unsub;
    }
  }, []);

  // Sync LOCAL wallet state (if connected here) to GLOBAL state
  useEffect(() => {
    if (wallet.connected && wallet.publicKey && window.updateGlobalWalletState) {
      window.updateGlobalWalletState({
        connected: true,
        publicKey: wallet.publicKey.toBase58(),
        walletName: wallet.wallet?.adapter.name.toLowerCase() || null
      });
    }
  }, [wallet.connected, wallet.publicKey, wallet.wallet]);

  // Wait for Solflare to be ready
  const waitForSolflare = async () => {
    if (typeof window === 'undefined' || !window.solflare) return false;
    try {
      await window.solflare.connect(); // если уже подключен, вернется сразу
      return window.solflare.isConnected && !!window.solflare.publicKey;
    } catch (e) {
      console.warn('Solflare connect failed', e);
      return false;
    }
  };

  const handleStake = async () => {
    if (onClick) onClick();

    const adapterConnected = wallet.connected && !!wallet.publicKey;
    const backpackConnected = globalState.connected && !!globalState.publicKey;

    // Check window.globalWalletState directly in case component state is stale
    const windowGlobalConnected = window.globalWalletState?.connected && !!window.globalWalletState?.publicKey;

    console.log('--- Handle Stake Check ---');
    console.log('Adapter connected:', adapterConnected);
    console.log('Global component state connected:', backpackConnected);
    console.log('Window global state connected:', windowGlobalConnected);
    console.log('Global state data:', globalState);
    console.log('Window global state data:', window.globalWalletState);

    // 1️⃣ Adapter напрямую
    if (adapterConnected) {
      console.log('Proceeding with adapter connection');
      setIsPopupOpen(true);
      return;
    }

    // 2️⃣ Глобальное состояние
    if (backpackConnected || windowGlobalConnected) {
      console.log('Proceeding with global state connection');
      // If window state is more up to date, sync it
      if (windowGlobalConnected && !backpackConnected && window.globalWalletState) {
        setGlobalState(window.globalWalletState);
      }
      setIsPopupOpen(true);
      return;
    }

    // 3️⃣ Solflare special case через localStorage
    const stored = localStorage.getItem('walletState');
    if (stored) {
      const parsed = JSON.parse(stored);
      if (parsed.connected && parsed.walletName?.toLowerCase() === 'solflare') {
        console.log('⚡ Solflare detected in localStorage, waiting for adapter...');
        try {
          // ждем пока adapter реально подключится
          const solflareWallet = await window.solflare.connect();
          if (window.solflare.isConnected && window.solflare.publicKey) {
            // теперь передаем в popup корректные props
            const newState = {
              connected: true,
              publicKey: window.solflare.publicKey.toString(),
              walletName: 'solflare',
            };
            if (window.updateGlobalWalletState) {
              window.updateGlobalWalletState(newState);
            }
            setGlobalState(newState);
            setIsPopupOpen(true);
            return;
          }
        } catch (e) {
          console.warn('Solflare connect failed', e);
        }
      }
    }
    // 4️⃣ Backpack special case - improved mobile support
    const backpackProvider = (window as any).backpack;
    if (backpackProvider && !globalState.connected) {
      console.log('⚡ Backpack provider detected, trying to connect...');
      try {
        // Check if already connected
        if (backpackProvider.isConnected || backpackProvider.connected) {
          console.log('Backpack already connected');
          const publicKey = backpackProvider.publicKey?.toString() || backpackProvider.publicKey;
          if (publicKey) {
            const newState = {
              connected: true,
              publicKey: publicKey,
              walletName: 'backpack',
            };
            if (window.updateGlobalWalletState) {
              window.updateGlobalWalletState(newState);
            }
            setGlobalState(newState);
            setIsPopupOpen(true);
            return;
          }
        }
        
        // Try to connect if not already connected
        if (backpackProvider.connect) {
          console.log('Trying to connect Backpack...');
          await backpackProvider.connect();
          
          // Wait a bit for connection to establish
          await new Promise(resolve => setTimeout(resolve, 500));
          
          const publicKey = backpackProvider.publicKey?.toString() || backpackProvider.publicKey;
          if (publicKey && (backpackProvider.isConnected || backpackProvider.connected)) {
            const newState = {
              connected: true,
              publicKey: publicKey,
              walletName: 'backpack',
            };
            if (window.updateGlobalWalletState) {
              window.updateGlobalWalletState(newState);
            }
            setGlobalState(newState);
            setIsPopupOpen(true);
            return;
          }
        }
      } catch (e) {
        console.warn(' Backpack connect failed:', e);
      }
    }
    
    // 5️⃣ Check localStorage for Backpack
    const storedBackpack = localStorage.getItem('walletState');
    if (storedBackpack) {
      const parsed = JSON.parse(storedBackpack);
      if (parsed.connected && parsed.walletName?.toLowerCase() === 'backpack') {
        console.log('⚡ Backpack found in localStorage, waiting for provider...');
        // Wait for backpack provider to be available
        let attempts = 0;
        const maxAttempts = 10;
        const checkBackpack = async () => {
          const bp = (window as any).backpack;
          if (bp && (bp.isConnected || bp.connected) && bp.publicKey) {
            const newState = {
              connected: true,
              publicKey: bp.publicKey.toString(),
              walletName: 'backpack',
            };
            if (window.updateGlobalWalletState) {
              window.updateGlobalWalletState(newState);
            }
            setGlobalState(newState);
            setIsPopupOpen(true);
            return;
          }
          
          attempts++;
          if (attempts < maxAttempts) {
            await new Promise(resolve => setTimeout(resolve, 500));
            return checkBackpack();
          }
        };
        await checkBackpack();
      }
    }

    setErrorMessage('Please connect your wallet first.');
    setTimeout(() => setErrorMessage(null), 5000);
  };


  const handleClosePopup = () => setIsPopupOpen(false);

  return (
    <div style={{ position: 'relative' }}>
      <button onClick={handleStake} className={className || "stake-sol-btn"}>
        Stake SOL
      </button>

      {errorMessage && (

        <div className="stake-btn-error" style={{
          padding: '0px',
          backgroundColor: '#fff8e6',
          color: '#e67e22',
          border: '1px solid #ffd54f',
          borderRadius: '8px',
          fontSize: '13px',
          textAlign: 'center',
          position: 'absolute',
          top: '90px',
          left: '0',
          right: '0',
          fontWeight: 500,
          zIndex: 10,
          boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
        }}>
          {errorMessage}
        </div>

      )}

      {isPopupOpen && (
        <StakePopup
          isOpen={isPopupOpen}
          onClose={handleClosePopup}
          wallet={wallet}
          globalPublicKey={globalState.publicKey}
          globalWalletName={globalState.walletName}
          devModeEnabled={true}
        />
      )}
    </div>
  );
};