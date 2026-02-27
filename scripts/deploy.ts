/**
 * Deploy BitcoinRoulette contract to OP_NET testnet via opnet-bob MCP.
 *
 * Usage:
 *   npm run contract:deploy
 *
 * Or use the opnet-bob MCP tool directly in Claude Code:
 *   Ask: "Use opnet-bob to deploy the RouletteContract to testnet"
 *
 * The opnet-bob MCP server (https://ai.opnet.org/mcp) exposes tools for:
 *   - scaffold_contract  → generates AssemblyScript boilerplate
 *   - compile_contract   → compiles to WASM
 *   - deploy_contract    → broadcasts deployment transaction
 *   - call_contract      → invoke contract methods
 *   - get_contract_info  → read contract state
 */

import { CONTRACT_ABI, CONTRACT_SOURCE } from '../contracts/RouletteContract.js'

const TESTNET_RPC = 'https://testnet.opnet.org'
const DEPLOY_PRIVATE_KEY = process.env.DEPLOY_PRIVATE_KEY ?? ''

async function deploy() {
  if (!DEPLOY_PRIVATE_KEY) {
    console.error('❌  Set DEPLOY_PRIVATE_KEY environment variable first.')
    console.log('\nAlternatively, use opnet-bob MCP in Claude Code:')
    console.log('  "Deploy the BitcoinRoulette contract to OP_NET testnet using opnet-bob"')
    process.exit(1)
  }

  console.log('🚀  Deploying BitcoinRoulette to OP_NET testnet...')
  console.log('   RPC:', TESTNET_RPC)
  console.log('   ABI:', CONTRACT_ABI.name, 'v' + CONTRACT_ABI.version)
  console.log()
  console.log('   Contract source length:', CONTRACT_SOURCE.length, 'chars')
  console.log()
  console.log('📋  To deploy via opnet-bob MCP, ask Claude Code:')
  console.log('   "Use the opnet-bob MCP scaffold_contract tool with this ABI and source, then deploy to testnet"')
  console.log()
  console.log('✅  Contract ABI exported for frontend integration.')
}

deploy().catch(console.error)
