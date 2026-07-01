'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import {
  Connection,
  LAMPORTS_PER_SOL,
  PublicKey,
  Transaction,
  Keypair,
  StakeProgram
} from '@solana/web3.js';

const VOTE_ACCOUNT = new PublicKey('J6KaKtLRj7eQGuVVL2CAz1AS9kDxsrmej9QbYkEtsiAD');
const MIN_STAKE = 0.01;

interface StakePopupProps {
  isOpen: boolean;
  onClose: () => void;
}

export const StakePopup: React.FC<StakePopupProps> = ({
  isOpen,
  onClose,
}) => {
  // const walletContext = useWallet();
  // const effectiveWallet = propWallet || walletContext;
  const {
    publicKey,
    connected,
    sendTransaction,
    disconnect,
  } = useWallet();

  // const getPublicKey = (): PublicKey | null => {
  //   if (effectiveWallet?.publicKey) return effectiveWallet.publicKey;
  //   if (walletContext.publicKey) return walletContext.publicKey;
  //
  //   // Fallback to global state if provided
  //   if (globalPublicKey) {
  //     try {
  //       return new PublicKey(globalPublicKey.toString());
  //     } catch (e) {
  //       console.warn('Invalid globalPublicKey passed to StakePopup:', e);
  //     }
  //   }
  //
  //   if (typeof window !== 'undefined' && (window as any).solana?.publicKey) {
  //     try {
  //       return new PublicKey((window as any).solana.publicKey.toString());
  //     } catch (e) { console.error(e); }
  //   }
  //   return null;
  // };

  // const publicKeyToUse = getPublicKey();
  // const isConnected = !!publicKey;
  const effectivePublicKey = publicKey;
  const isConnected = !!publicKey || !!(window as any)?.globalWalletState?.publicKey;
  const [walletKey, setWalletKey] = useState<string | null>(null);

  const [amount, setAmount] = useState('');
  const [message, setMessage] = useState('');
  const [availableBalance, setAvailableBalance] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [amountError, setAmountError] = useState<string | null>(null);

  const [jitoValue, setJitoValue] = useState<number | null>(null);
  const [uptime, setUptime] = useState<number | null>(null);
  const [skipRate, setSkipRate] = useState<number | null>(null);
  const isSubmittingRef = useRef(false);


  // ✅ Инициализация Connection без WebSocket
  const connection = useMemo(
    () => new Connection('https://mainnet.helius-rpc.com/?api-key=749e48d5-4f8a-4736-931a-d588a9f99cab', 'confirmed'),
    []
  );

  const cachedBlockhash = useRef<{ blockhash: string; lastValidBlockHeight: number } | null>(null);
  const cachedRentExempt = useRef<number | null>(null);

  useEffect(() => {
    if (publicKey) {
      setWalletKey(publicKey.toBase58());
      return;
    }

    if (window?.globalWalletState?.publicKey) {
      setWalletKey(window.globalWalletState.publicKey);
    }
  }, [publicKey]);


  useEffect(() => {
    if (!isOpen) return;
    const updateCache = async () => {
      try {
        // const [blockhashInfo, rentExempt] = await Promise.all([
        //   connection.getLatestBlockhash(),
        //   connection.getMinimumBalanceForRentExemption(StakeProgram.space)
        // ]);
        const [blockhashInfo, rentExempt]: [
          Awaited<ReturnType<typeof connection.getLatestBlockhash>>,
          number
        ] = await Promise.all([
          connection.getLatestBlockhash(),
          connection.getMinimumBalanceForRentExemption(StakeProgram.space)
        ]);
        console.log('Blockhash Info:', blockhashInfo);
        console.log('Rent Exempt:', rentExempt);
        cachedBlockhash.current = blockhashInfo;
        cachedRentExempt.current = rentExempt;
      } catch (err: any) { console.error('Cache error:', err.message); }
    };
    updateCache();
    const interval = setInterval(updateCache, 30000);
    return () => clearInterval(interval);
  }, [isOpen, connection]);

  useEffect(() => {
    if (!isOpen || !publicKey) {
      setAvailableBalance(null);
      return;
    }
    // Removed AbortController as 'signal' option is not supported by getBalance with commitment string
    connection.getBalance(publicKey, 'confirmed')
      .then(lamports => setAvailableBalance(lamports / LAMPORTS_PER_SOL))
      .catch(() => setAvailableBalance(null));
    // No cleanup needed for AbortController if it's not used
  }, [isOpen, publicKey, connection]);


  useEffect(() => {
    if (!isOpen || !walletKey) {
      setAvailableBalance(null);
      return;
    }
console.log('====== GET BALANCE =====')
    connection
        .getBalance(new PublicKey(walletKey), 'confirmed')
        .then((lamports) => {
          setAvailableBalance(lamports / LAMPORTS_PER_SOL);
        })
        .catch((err) => {
          console.error('Balance error:', err);
          setAvailableBalance(null);
        });

  }, [isOpen, walletKey, connection]);


//   useEffect(() => {
//     if (!isOpen || !effectivePublicKey) {
//       setAvailableBalance(null);
//       return;
//     }
// console.log(connection);
//     connection
//         .getBalance(effectivePublicKey, 'confirmed')
//         .then((lamports) => {
//           setAvailableBalance(lamports / LAMPORTS_PER_SOL);
//         })
//         .catch((err) => {
//           console.error('Balance error:', err);
//           setAvailableBalance(null);
//         });
//
//   }, [isOpen, effectivePublicKey, connection]);


  useEffect(() => {
    if (!isOpen) {
      setAvailableBalance(null);
      return;
    }

    if (!publicKey) {
      setAvailableBalance(null);
      return;
    }


    connection
      .getBalance(publicKey, 'confirmed')
      .then(lamports => {
        const bal = lamports / LAMPORTS_PER_SOL;
        setAvailableBalance(bal);
      })
      .catch(err => {
        console.error('Ошибка получения баланса:', err);
        setAvailableBalance(null);
      });

  }, [isOpen, publicKey, connection]);   // ← только эти три зависимости


  useEffect(() => {
    if (!isOpen) return;
    fetch("https://kobe.mainnet.jito.network/api/v1/steward_events?limit=1&event_type=ScoreComponentsV2&vote_account=53RJBy7aBGA7Aag6AryxEmBbsHDgwfBWagLrPbGHnfvR")
      .then(res => res.json())
      .then(data => {
        const score = Math.round(data.events[0].data.score * 10000) / 100;
        setJitoValue(score);
      }).catch(() => { });

    fetch("https://api.stakewiz.com/validator/53RJBy7aBGA7Aag6AryxEmBbsHDgwfBWagLrPbGHnfvR")
      .then(res => res.json())
      .then(data => {
        setSkipRate(Math.round(data.skip_rate * 100) / 100);
        setUptime(data.uptime);
      }).catch(() => { });
  }, [isOpen]);

  const getWalletProvider = () => {
    const w = window as any;

    if (w.phantom?.solana?.isPhantom) {
      console.log("Using Phantom");
      return w.phantom.solana;
    }

    if (w.backpack?.solana) {
      console.log("Using Backpack.solana");
      return w.backpack.solana;
    }

    if (w.backpack) {
      console.log("Using Backpack");
      return w.backpack;
    }

    if (w.solflare) {
      console.log("Using Solflare");
      return w.solflare;
    }

    return w.solana;
  };


  const resolvePublicKey = () => {
    if (publicKey) return publicKey;

    const gw = (window as any)?.globalWalletState?.publicKey;
    if (gw) return new PublicKey(gw);

    const sol = (window as any)?.solana?.publicKey;
    if (sol) return new PublicKey(sol.toString());

    return null;
  };


  const handleConfirm = async () => {
    try {
      if (!walletKey) return;

      const num = parseFloat(amount);
      if (isNaN(num) || num < MIN_STAKE) {
        setAmountError(`Minimum ${MIN_STAKE} SOL`);
        return;
      }

      setIsSubmitting(true);
      setMessage("Preparing transaction...");

      const walletPublicKey = new PublicKey(walletKey);

      const { blockhash } = await connection.getLatestBlockhash("confirmed");

      const rentExempt =
          cachedRentExempt.current ||
          (await connection.getMinimumBalanceForRentExemption(StakeProgram.space));

      const lamports = Math.floor(num * LAMPORTS_PER_SOL) + rentExempt;

      const stakeAccount = Keypair.generate();

      // 1. build tx
      const tx = new Transaction().add(
          StakeProgram.createAccount({
            fromPubkey: walletPublicKey,
            stakePubkey: stakeAccount.publicKey,
            authorized: {
              staker: walletPublicKey,
              withdrawer: walletPublicKey,
            },
            lamports,
          })
      );

      tx.feePayer = walletPublicKey;
      tx.recentBlockhash = blockhash;

      // 2. IMPORTANT: sign stake account FIRST
      tx.partialSign(stakeAccount);

      setMessage("Waiting for wallet approval...");

      // 3. pick provider
      const provider =
          (window as any).backpack?.solana ||
          (window as any).phantom?.solana ||
          (window as any).solflare ||
          (window as any).solana;

      if (!provider?.signTransaction) {
        throw new Error("Wallet does not support signTransaction");
      }

      // 4. wallet signs LAST
      const signedTx = await provider.signTransaction(tx);

      setMessage("Sending transaction...");

      const signature = await connection.sendRawTransaction(
          signedTx.serialize(),
          {
            skipPreflight: false,
            preflightCommitment: "confirmed",
          }
      );

      setMessage("Confirming...");

      await connection.confirmTransaction(signature, "confirmed");

      setIsSubmitting(false);
      setMessage("");

      onClose();

      alert(`Success!\n${signature}`);
    } catch (err: any) {
      console.error("TX ERROR:", err);
      setIsSubmitting(false);
      setAmountError(err?.message || "Transaction failed");
    }
  };



  const _handleConfirm = async () => {
    try {
      if (!walletKey) return;

      if (!cachedBlockhash.current || !cachedRentExempt.current) {
        setAmountError('Loading details...');
        return;
      }

      const num = parseFloat(amount);
      if (isNaN(num) || num < MIN_STAKE) {
        setAmountError(`Minimum ${MIN_STAKE} SOL`);
        return;
      }

      setIsSubmitting(true);
      setMessage('Preparing transaction...');

      const walletPublicKey = new PublicKey(walletKey);

      const { blockhash } = await connection.getLatestBlockhash('confirmed');

      const rentExempt =
          cachedRentExempt.current ||
          (await connection.getMinimumBalanceForRentExemption(StakeProgram.space));

      const lamports = Math.floor(num * LAMPORTS_PER_SOL) + rentExempt;

      const stakeAccount = Keypair.generate();

      // ─────────────────────────────
      // STEP 1: CREATE STAKE ACCOUNT
      // ─────────────────────────────
      const createTx = new Transaction().add(
          StakeProgram.createAccount({
            fromPubkey: walletPublicKey,
            stakePubkey: stakeAccount.publicKey,
            authorized: {
              staker: walletPublicKey,
              withdrawer: walletPublicKey,
            },
            lamports,
          })
      );

      createTx.feePayer = walletPublicKey;
      createTx.recentBlockhash = blockhash;

      setMessage('Waiting for wallet approval (create stake)...');

      // const provider =
      //     (window as any).phantom?.solana ||
      //     (window as any).backpack?.solana ||
      //     (window as any).solflare ||
      //     (window as any).solana;

      const provider = await getWalletProvider();

      if (!provider?.signTransaction) {
        throw new Error('Wallet does not support signTransaction');
      }

      // SIGN + SEND CREATE
      const signedCreate = await provider.signTransaction(createTx);
      signedCreate.partialSign(stakeAccount);

      const createSig = await connection.sendRawTransaction(
          signedCreate.serialize(),
          {
            skipPreflight: false,
            preflightCommitment: 'confirmed',
          }
      );

      setMessage('Confirming stake account...');

      // wait create confirmation
      await connection.confirmTransaction(createSig, 'confirmed');

      // ─────────────────────────────
      // STEP 2: DELEGATE (separate tx)
      // ─────────────────────────────
      setMessage('Delegating stake...');

      const delegateTx = new Transaction().add(
          StakeProgram.delegate({
            stakePubkey: stakeAccount.publicKey,
            authorizedPubkey: walletPublicKey,
            votePubkey: VOTE_ACCOUNT,
          })
      );

      delegateTx.feePayer = walletPublicKey;
      delegateTx.recentBlockhash = (await connection.getLatestBlockhash()).blockhash;

      const signedDelegate = await provider.signTransaction(delegateTx);

      const delegateSig = await connection.sendRawTransaction(
          signedDelegate.serialize(),
          {
            skipPreflight: false,
            preflightCommitment: 'confirmed',
          }
      );

      await connection.confirmTransaction(delegateSig, 'confirmed');

      setIsSubmitting(false);
      setMessage('');

      // onClose();

      alert(`Success!\nStake: ${createSig}\nDelegate: ${delegateSig}`);
      if (typeof window !== 'undefined' && (window as any).showSuccessPopup) {
        (window as any).showSuccessPopup(
            `Transaction Successful!\n\nStake: ${createSig}\nDelegate: ${delegateSig}\n\nView on Solana Explorer: https://solana.fm/tx/${createSig}`
        );
      }

      // Отключаем кошелёк и перезагружаем страницу
      setTimeout(async () => {
        try {
          if (window.solana?.isConnected) {
            await window.solana.disconnect();
          }
          // или если используешь wallet-adapter:
          // await wallet?.disconnect?.();

          window.location.reload();
        } catch (err) {
          console.warn("Не удалось отключить кошелёк перед перезагрузкой", err);
          window.location.reload(); // всё равно перезагружаем
        }
      }, 1200); // 1.2 секунды задержки, чтобы пользователь успел увидеть попап

    } catch (err: any) {
      console.error('TX ERROR:', err);
      setIsSubmitting(false);
      setAmountError(err?.message || 'Transaction failed');
    }
  };


  const handleConfirm2 = async () => {
    try {
      if (!walletKey) return;

      const num = parseFloat(amount);
      if (isNaN(num) || num < MIN_STAKE) {
        setAmountError(`Minimum ${MIN_STAKE} SOL`);
        return;
      }

      setIsSubmitting(true);
      setMessage('Preparing transaction...');

      const walletPublicKey = new PublicKey(walletKey);

      const { blockhash } = await connection.getLatestBlockhash('confirmed');

      const rentExempt = await connection.getMinimumBalanceForRentExemption(
          StakeProgram.space
      );

      const lamports = Math.floor(num * LAMPORTS_PER_SOL) + rentExempt;

      const stakeAccount = Keypair.generate();

      // 🔥 STEP 1 TX (ONLY CREATE + INIT)
      const tx = new Transaction().add(
          StakeProgram.createAccount({
            fromPubkey: walletPublicKey,
            stakePubkey: stakeAccount.publicKey,
            authorized: {
              staker: walletPublicKey,
              withdrawer: walletPublicKey,
            },
            lamports,
          })
      );

      tx.feePayer = walletPublicKey;
      tx.recentBlockhash = blockhash;

      setMessage('Waiting for wallet signature...');

      const provider =
          (window as any).phantom?.solana ||
          (window as any).solflare ||
          (window as any).backpack ||
          (window as any).solana;

      if (!provider?.signTransaction) {
        throw new Error('Wallet does not support signTransaction');
      }

      const signedTx = await provider.signTransaction(tx);

      signedTx.partialSign(stakeAccount);

      setMessage('Sending transaction...');

      const signature = await connection.sendRawTransaction(
          signedTx.serialize(),
          {
            skipPreflight: false,
            preflightCommitment: 'confirmed',
          }
      );

      setMessage('Confirming on-chain...');

      let confirmed = false;

      for (let i = 0; i < 30; i++) {
        const { value } = await connection.getSignatureStatuses([signature]);
        const status = value[0];

        if (status?.err) throw new Error(JSON.stringify(status.err));

        if (
            status?.confirmationStatus === 'confirmed' ||
            status?.confirmationStatus === 'finalized'
        ) {
          confirmed = true;
          break;
        }

        await new Promise(r => setTimeout(r, 1500));
      }

      if (!confirmed) throw new Error('Confirmation timeout');

      setIsSubmitting(false);
      setMessage('');

      onClose();
      alert(`Stake account created: ${signature}`);

    } catch (err: any) {
      console.error(err);
      setIsSubmitting(false);
      setAmountError(err?.message || 'Transaction failed');
    }
  };

  const handleConfirmOld = async () => {
    if (!walletKey) {
      // setAmountError('Wallet not connected');
      return;
    }
    if (!cachedBlockhash.current || !cachedRentExempt.current) {
      setAmountError('Loading details...');
      return;
    }
    const num = parseFloat(amount);

    if (isNaN(num) || num < MIN_STAKE) {
      setAmountError(`Minimum ${MIN_STAKE} SOL`);
      return;
    }
    // if (availableBalance !== null && num > availableBalance) {
    //   setAmountError('Insufficient balance');
    //   return;
    // }

    try {
      isSubmittingRef.current = true;
      setIsSubmitting(true);
      setMessage('Fetching fresh network data...');

      // Get fresh blockhash right before signing
      const { blockhash } = await connection.getLatestBlockhash('confirmed');

      const rentExempt =
        cachedRentExempt.current ||
        (await connection.getMinimumBalanceForRentExemption(StakeProgram.space));

      const lamports = Math.floor(num * LAMPORTS_PER_SOL) + rentExempt;

      const stakeAccount = Keypair.generate();


      
      // Create PublicKey from walletKey string
      const walletPublicKey = new PublicKey(walletKey!);

      const tx = new Transaction().add(
        StakeProgram.createAccount({
          fromPubkey: walletPublicKey,
          stakePubkey: stakeAccount.publicKey,
          authorized: {
            staker: walletPublicKey,
            withdrawer: walletPublicKey,
          },
          lamports,
        }),
        StakeProgram.delegate({
          stakePubkey: stakeAccount.publicKey,
          authorizedPubkey: walletPublicKey,
          votePubkey: VOTE_ACCOUNT,
        })
      );

      tx.feePayer = walletPublicKey;
      tx.recentBlockhash = blockhash;

      // ────────────────────────────────────────────────
      //  Important: sign with wallet FIRST
      // ────────────────────────────────────────────────

      setMessage('Waiting for wallet signature...');
      
      // Determine which wallet provider to use based on what's connected
      let provider = null;
      
      // Check window.globalWalletState to see which wallet is connected
      const globalState = (window as any).globalWalletState;
      const walletName = globalState?.walletName;
      
      // console.log('Connected wallet name:', walletName);
      // console.log('Global state:', globalState);
      // console.log('Available providers:', {
      //   solflare: !!(window as any).solflare,
      //   backpack: !!(window as any).backpack,
      //   phantom: !!(window as any).phantom?.solana,
      //   solana: !!(window as any).solana
      // });
      
      // Try to determine provider by wallet name first
      if (walletName) {
        const nameLower = walletName.toLowerCase();
        
        if (nameLower.includes('solflare')) {
          provider = (window as any).solflare;
          console.log('Using Solflare provider');
        } else if (nameLower.includes('backpack')) {
          provider = (window as any).backpack;
          console.log('Using Backpack provider');
        } else if (nameLower.includes('coinbase')) {
          provider = (window as any).coinbase?.solana;
          console.log('Using Coinbase provider');
        } else if (nameLower.includes('phantom')) {
          provider = (window as any).phantom?.solana;
          console.log('Using Phantom provider');
        }
      }
      
      // Fallback: try to detect from connected providers
      if (!provider) {
        console.log('No wallet name detected, trying fallback detection...');
        
        // Check which provider is actually connected
        if ((window as any).solflare?.isConnected || (window as any).solflare?.publicKey) {
          provider = (window as any).solflare;
          console.log('Fallback: Using Solflare');
        } else if ((window as any).backpack?.isConnected || (window as any).backpack?.publicKey) {
          provider = (window as any).backpack;
          console.log('Fallback: Using Backpack');
        } else if ((window as any).phantom?.solana?.isConnected || (window as any).phantom?.solana?.publicKey) {
          provider = (window as any).phantom?.solana;
          console.log('Fallback: Using Phantom');
        } else if ((window as any).solana?.isConnected || (window as any).solana?.publicKey) {
          provider = (window as any).solana;
          console.log('Fallback: Using window.solana');
        }
      }
      
      console.log('Final provider:', provider);
      
      if (!provider?.signTransaction) {
        throw new Error('Wallet does not support signTransaction');
      }

      // Let Phantom sign first (this is what removes the warning)
      const signedTx = await provider.signTransaction(tx);
      // Then apply the stakeAccount signature
      signedTx.partialSign(stakeAccount);

      const sig = await provider.sendTransaction(tx, connection);

      // Now send the fully signed transaction ourselves
      setMessage('Sending transaction...');

      // ═══════════════════════════════════════════════════
      // 🧪 TEST MODE: Comment out real transaction for testing
      // ═══════════════════════════════════════════════════
      const TEST_MODE = false; // Set to false for real transactions
      
      let signature: string;
      
      if (TEST_MODE) {
        console.log('🧪 TEST MODE: Simulating successful transaction...');
        await new Promise(r => setTimeout(r, 2000)); // Simulate delay
        signature = '5K9uN8P3WpY7z9L2XqR4mJ6tV8wB3cD1eF2gH3iJ4kL5mN6oP7qR8sT9uV0wX1yZ2A3B4C5D6E7F8G9H0'; // Fake signature
        console.log('🧪 TEST MODE: Using fake signature:', signature);
      } else {
        // REAL TRANSACTION (uncomment when ready)
        signature = await connection.sendRawTransaction(signedTx.serialize(), {
          skipPreflight: false,           // recommended: let RPC simulate first
          preflightCommitment: 'confirmed',
          maxRetries: 3,
        });
      }

      setMessage('Confirming on-chain...');

      // ═══════════════════════════════════════════════════
      // 🧪 TEST MODE: Skip real confirmation for testing
      // ═══════════════════════════════════════════════════
      let confirmed = false;
      
      if (!TEST_MODE) {
        // REAL CONFIRMATION (only when TEST_MODE = false)
        for (let i = 0; i < 40; i++) {
          const { value: statuses } = await connection.getSignatureStatuses([signature]);
          const status = statuses[0];

          if (status?.err) {
            throw new Error(`Transaction failed: ${JSON.stringify(status.err)}`);
          }

          if (
            status?.confirmationStatus === 'confirmed' ||
            status?.confirmationStatus === 'finalized'
          ) {
            confirmed = true;
            break;
          }

          await new Promise((r) => setTimeout(r, 2000));
        }

        if (!confirmed) {
          throw new Error('Confirmation timeout');
        }
      } else {
        // TEST MODE: Auto-confirm
        console.log('🧪 TEST MODE: Auto-confirming transaction...');
        await new Promise(r => setTimeout(r, 1500)); // Simulate confirmation
        confirmed = true;
      }

      setIsSubmitting(false);
      isSubmittingRef.current = false;

      console.log('Transaction successful! Showing success popup...');
      console.log('Signature:', signature);
      
      // Show success popup directly instead of using window.showSuccessPopup
      onClose(); // Close the stake popup first
      
      // Create success popup container
      const container = document.createElement('div');
      container.id = 'success-popup-container';
      container.style.position = 'fixed';
      container.style.inset = '0';
      container.style.background = 'rgba(0,0,0,0.6)';
      container.style.display = 'flex';
      container.style.alignItems = 'center';
      container.style.justifyContent = 'center';
      container.style.zIndex = '10000';

      // Create popup content
      const popup = document.createElement('div');
      popup.className = 'success-popup-inner';
      popup.style.background = '#1a1a1a';
      popup.style.padding = '30px';
      popup.style.width = '90%';
      popup.style.maxWidth = '415px';
      popup.style.textAlign = 'center';
      popup.style.position = 'relative';
      popup.style.marginTop = '120px';

      // Success icon
      const icon = document.createElement('div');
      icon.className = 'success-popup-icon';

      // Close button
      const closeIcon = document.createElement('div');
      closeIcon.className = 'success-popup-close';
      closeIcon.innerHTML = '&times;';
      closeIcon.style.position = 'absolute';
      closeIcon.style.top = '-20px';
      closeIcon.style.right = '-22px';
      closeIcon.style.color = '#000';
      closeIcon.style.fontSize = '19px';
      closeIcon.style.cursor = 'pointer';
      closeIcon.onclick = () => {
        if (document.body.contains(container)) {
          document.body.removeChild(container);
        }
      };

      // Signature container - only title text, no signature hash
      const signatureContainer = document.createElement('div');
      signatureContainer.className = 'success-popup-signature-container';
      
      const signatureTitle = document.createElement('div');
      signatureTitle.textContent = "You've successfully delegated SOL to Darktower. Your stake will start earning rewards from the next epoch.";
      signatureTitle.style.color = '#fff';
      signatureTitle.style.fontSize = '16px';
      signatureTitle.style.marginBottom = '8px';
      signatureTitle.style.lineHeight = '1.5';

      signatureContainer.appendChild(signatureTitle);

      // Button container with text and close button
      const buttonContainer = document.createElement('div');
      buttonContainer.className = 'success-popup-button-container';
      buttonContainer.style.marginTop = '25px';

      const buttonText = document.createElement('div');
      buttonText.textContent = "You can stake tokens in your wallet's `Staking` tab. Feeling fancy already? You should - your SOL in the right hands";
      buttonText.className = 'success-popup-button-text';
      buttonText.style.color = '#fff';
      buttonText.style.fontSize = '14px';
      buttonText.style.marginBottom = '20px';
      buttonText.style.lineHeight = '1.5';
      buttonText.style.display = 'none'; // HIDE this text in success popup

      // Explorer link
      const linkContainer = document.createElement('div');
      linkContainer.className = 'success-popup-link-container';
      linkContainer.style.marginBottom = '20px';

      const link = document.createElement('a');
      link.href = `https://solana.fm/tx/${signature}`;
      link.textContent = 'View transaction on Solana Explorer';
      link.target = '_blank';
      link.className = 'success-popup-explorer-link-new';
      link.style.color = '#b8a269';
      link.style.textDecoration = 'none';
      link.style.fontSize = '14px';

      linkContainer.appendChild(link);

      // Close button
      const closeButton = document.createElement('button');
      closeButton.textContent = 'Close';
      closeButton.className = 'success-popup-close-button';
      closeButton.onclick = () => {
        if (document.body.contains(container)) {
          document.body.removeChild(container);
        }
      };

      buttonContainer.appendChild(buttonText);
      buttonContainer.appendChild(linkContainer);
      buttonContainer.appendChild(closeButton);

      // Assemble popup
      popup.appendChild(icon);
      popup.appendChild(closeIcon);
      popup.appendChild(signatureContainer);
      popup.appendChild(buttonContainer);
      container.appendChild(popup);

      // Add to DOM
      document.body.appendChild(container);
      
      console.log('Success popup added to DOM');

      // Отключаем кошелёк и перезагружаем страницу
      if (!TEST_MODE) {
        // REAL MODE: Disconnect and reload
        setTimeout(async () => {
          try {
            if (window.solana?.isConnected) {
              await window.solana.disconnect();
            }
            // или если используешь wallet-adapter:
            // await wallet?.disconnect?.();

            window.location.reload();
          } catch (err) {
            console.warn("Не удалось отключить кошелёк перед перезагрузкой", err);
            window.location.reload(); // всё равно перезагружаем
          }
        }, 1200); // 1.2 секунды задержки, чтобы пользователь успел увидеть попап
      } else {
        console.log('🧪 TEST MODE: Skipping disconnect and reload - popup stays visible');
      }

    } catch (err: any) {
      console.error('TX Error:', err);
      setIsSubmitting(false);
      isSubmittingRef.current = false;

      if (err.code === 4001 || err.message?.includes('rejected')) {
        setAmountError('Transaction cancelled');
      } else if (err.code === -32603) {
        setAmountError('Internal wallet error (-32603). Check balance or try again.');
      } else {
        setAmountError(err.message || 'Transaction failed');
      }
    }

  };


  useEffect(() => { if (isOpen) { setMessage(''); setAmountError(null); isSubmittingRef.current = false; setIsSubmitting(false); } }, [isOpen]);

  if (!isOpen) return null;

  // Add showSuccessPopup function to window object for WordPress integration
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.showSuccessPopup = (message: string) => {
        // Закрываем основное окно стейкинга
        onClose();

        // Create container div
        const container = document.createElement('div');
        container.id = 'success-popup-container';
        container.style.position = 'flex';
        container.style.inset = '0';
        container.style.background = 'rgba(0,0,0,0.6)';
        container.style.display = 'flex';
        container.style.alignItems = 'center';
        container.style.justifyContent = 'center';
        container.style.zIndex = '1000';
        // container.style.fontFamily = 'Open Sans, sans-serif';

        // Create popup content
        const popup = document.createElement('div');
        popup.className = 'success-popup-inner';
        popup.style.background = '#1a1a1a';
        // popup.style.borderRadius = '16px';
        popup.style.padding = '30px';
        popup.style.width = '90%';
        popup.style.maxWidth = '415px';
        popup.style.textAlign = 'center';
        popup.style.position = 'relative';
        popup.style.marginTop = '120px';
        // popup.style.boxShadow = '0 10px 25px rgba(0,0,0,0.5)';

        // Create title
        const title = document.createElement('h2');
        title.textContent = 'You`ve successfully delegated SOL to Darktower. Your stake will start earning rewards from the next epoch.';
        title.style.color = '#fff';
        title.style.marginBottom = '20px';
        title.style.fontSize = '28px';
        title.style.fontWeight = 'bold';

        // Create success icon with background image
        const icon = document.createElement('div');
        icon.className = 'success-popup-icon';

        const closeIcon = document.createElement('div');
        closeIcon.className = 'success-popup-close';
        closeIcon.innerHTML = '&times;';

        // Add click handler to close the popup
        closeIcon.onclick = () => {
          document.body.removeChild(container);
        };

        // Create message container
        const messageContainer = document.createElement('div');
        messageContainer.style.color = '#fff';
        messageContainer.style.marginBottom = '25px';
        messageContainer.style.fontSize = '16px';
        messageContainer.style.lineHeight = '1.5';
        messageContainer.style.whiteSpace = 'pre-line';
        messageContainer.style.wordBreak = 'break-word';
        messageContainer.textContent = message;

        // Create signature container with better styling
        const signatureContainer = document.createElement('div');
        signatureContainer.className = 'success-popup-signature-container';

        // Extract signature from message
        const signatureMatch = message.match(/Signature: ([A-Za-z0-9]+)/);
        if (signatureMatch && signatureMatch[1]) {
          const signatureTitle = document.createElement('div');
          signatureTitle.textContent = 'You`ve successfully delegated SOL to Darktower. Your stake will start earning rewards from the next epoch.';
          signatureTitle.style.color = '#fff';
          signatureTitle.style.fontSize = '16px';
          signatureTitle.style.marginBottom = '8px';

          const signatureText = document.createElement('div');
          signatureText.textContent = signatureMatch[1];
          signatureText.style.color = '#ff8480';
          signatureText.style.fontFamily = 'monospace';
          signatureText.style.fontSize = '13px';
          signatureText.style.wordBreak = 'break-all';
          signatureText.style.display = 'none';

          signatureContainer.appendChild(signatureTitle);
          signatureContainer.appendChild(signatureText);
        }

        // Create a div with red background to contain the close button
        const buttonContainer = document.createElement('div');
        buttonContainer.className = 'success-popup-button-container';

        // Create text above the button
        const buttonText = document.createElement('div');
        buttonText.textContent = "You can stake tokens in your wallet's `Staking` tab. Feeling fancy already? You should - your SOL in the right hands";
        buttonText.className = 'success-popup-button-text';

        buttonContainer.appendChild(buttonText);

        // Create explorer link
        const linkMatch = message.match(/(solana\.fm\/tx\/[A-Za-z0-9]+)/);
        if (linkMatch && linkMatch[1]) {
          const linkContainer = document.createElement('div');
          linkContainer.className = 'success-popup-link-container';

          const link = document.createElement('a');
          link.href = `https://${linkMatch[1]}`;
          link.textContent = 'View transaction on Solana Explorer';
          link.target = '_blank';
          link.className = 'success-popup-explorer-link-new';

          buttonContainer.appendChild(linkContainer);
          linkContainer.appendChild(link);
        }

        // Create close button
        const closeButton = document.createElement('button');
        closeButton.textContent = 'Close';
        closeButton.className = 'success-popup-close-button';
        closeButton.onclick = () => {
          document.body.removeChild(container);
        };

        buttonContainer.appendChild(closeButton);

        // Assemble popup
        popup.appendChild(icon);
        popup.appendChild(closeIcon);
        // popup.appendChild(title);
        if (signatureMatch && signatureMatch[1]) {
          popup.appendChild(signatureContainer);
        }
        popup.appendChild(buttonContainer);
        container.appendChild(popup);

        // Add to DOM
        document.body.appendChild(container);
      };
    }

    // Cleanup function
    return () => {
      if (typeof window !== 'undefined' && window.showSuccessPopup) {
        delete window.showSuccessPopup;
      }
      // ❌ Мы УДАЛИЛИ отсюда removeChild(existingContainer), 
      // чтобы попап успеха не исчезал при закрытии основного окна стейкинга.
    };
  }, []);

  return (
    <div className="stake-popup-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
      <div className="stake-popup-content">
        <div className="stake-popup-header"></div>
        <div className="stake-popup-tips">
          Not all heroes wield swords — some delegate wisely.<br />
          By staking with Dark Tower, you join the ranks of elite defenders of the chain
        </div>

        <div className="flex">
          <div className="col-param">{uptime ?? '?'}%<br /><span>Uptime</span></div>
          <div className="col-param">{skipRate ?? '?'}%<br /><span>Skip Rate</span></div>
          <div className="col-param">{jitoValue ?? '?'}<br /><span>Jito Score</span></div>
        </div>

        <button onClick={onClose} className="success-popup-confirm-close">x</button>

        <div className="red-content-popup">
          <div className="red-content">
            <p className="text-amount">
              Available amount: <span className="amount-value">{availableBalance !== null ? availableBalance.toFixed(3) : (isConnected ? 'Loading...' : 'Connect wallet')}</span>
            </p>

            <div className="input-container">
              <span className="input-icon i-sol"></span>
              <input
                type="text"
                placeholder={`${MIN_STAKE} SOL`}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="stake-input"
                disabled={isSubmitting}
              />
              {amountError && <div style={{ color: '#000', marginTop: 5, fontWeight: 'bold', fontSize: '12px' }}>❌ {amountError}</div>}
              {message && <div style={{ color: '#000', marginTop: 5, fontSize: '12px' }}>ℹ️ {message}</div>}
            </div>

            <div className="stake-button-container">
              <button
                onClick={handleConfirm}
                className="stake-submit-btn"
                disabled={isSubmitting || !isConnected}
                style={{ opacity: (isSubmitting || !isConnected) ? 0.4 : 1 }}
              >
                {isSubmitting ? 'Sending...' : 'Stake'}
              </button>
            </div>
            
            <span className="text-footer">Your tokens never leave your wallet — you're simply delegating your vote power.</span>
          </div>
        </div>
      </div>
    </div >
  );
};