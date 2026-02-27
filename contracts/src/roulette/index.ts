import { Blockchain } from '@btc-vision/btc-runtime/runtime';
import { revertOnError } from '@btc-vision/btc-runtime/runtime/abort/abort';
import { BitcoinRoulette } from './BitcoinRoulette';

// ─── Entry point — DO NOT add custom logic here ───────────────────────────────
Blockchain.contract = (): BitcoinRoulette => {
    return new BitcoinRoulette();
};

// Required: re-export the runtime ABI surface
export * from '@btc-vision/btc-runtime/runtime/exports';

// Required: route AssemblyScript abort() calls through OP_NET's revert handler
export function abort(message: string, fileName: string, line: u32, column: u32): void {
    revertOnError(message, fileName, line, column);
}
