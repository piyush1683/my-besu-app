const { Web3 } = require('web3');
const fs = require('fs');
const path = require('path');

// Configuration
const RPC_URL = process.env.RPC_URL || 'http://localhost:21001';
const PRIVATE_KEY = process.env.PRIVATE_KEY || '0x8f2a55949038a9610f50fb23b5883af3b4ecb3c3bb792cbcefbd1542c692be63';

// Tokens to deploy for each entity
const TOKEN_CONFIGS = [
    { entityName: "Barclays Bank PLC", currency: "GBP", decimals: 2 },
    { entityName: "Barclays Bank PLC", currency: "USD", decimals: 2 },
    { entityName: "Barclays Bank PLC", currency: "EUR", decimals: 2 },
    { entityName: "Barclays Capital Inc", currency: "GBP", decimals: 2 },
    { entityName: "Barclays Capital Inc", currency: "USD", decimals: 2 },
    { entityName: "Barclays Capital Inc", currency: "HKD", decimals: 2 },
    { entityName: "Barclays bank US", currency: "USD", decimals: 2 },
    { entityName: "Barclays bank US", currency: "EUR", decimals: 2 }
];

async function deployTokens() {
    try {
        console.log('\n🪙 Deploying Tokenized Deposit Tokens...\n');

        // Load factory deployment
        const deploymentPath = path.join(__dirname, 'factory_deployment.json');
        if (!fs.existsSync(deploymentPath)) {
            console.error('❌ Factory not deployed. Run: node deploy_factory.js');
            process.exit(1);
        }
        const deployment = JSON.parse(fs.readFileSync(deploymentPath, 'utf8'));

        // Load registered entities
        const entitiesPath = path.join(__dirname, 'entities.json');
        if (!fs.existsSync(entitiesPath)) {
            console.error('❌ Entities not registered. Run: node register_entities.js');
            process.exit(1);
        }
        const entities = JSON.parse(fs.readFileSync(entitiesPath, 'utf8'));

        // Load factory ABI
        const artifactPath = path.join(__dirname, 'build', 'TokenizedDepositFactory.json');
        const artifact = JSON.parse(fs.readFileSync(artifactPath, 'utf8'));

        // Connect to Web3
        const web3 = new Web3(RPC_URL);
        const account = web3.eth.accounts.privateKeyToAccount(PRIVATE_KEY);
        web3.eth.accounts.wallet.add(account);

        console.log('📡 Connected to:', RPC_URL);
        console.log('🏭 Factory Address:', deployment.address);
        console.log('👤 Deployer:', account.address);
        console.log();

        // Create factory contract instance
        const factory = new web3.eth.Contract(artifact.abi, deployment.address);

        // Deploy tokens
        const deployedTokens = [];
        
        for (let i = 0; i < TOKEN_CONFIGS.length; i++) {
            const config = TOKEN_CONFIGS[i];
            
            // Find entity ID
            const entity = entities.find(e => e.legalName === config.entityName);
            if (!entity) {
                console.log(`⚠️  Entity not found: ${config.entityName}, skipping...`);
                continue;
            }

            console.log(`${i + 1}. Deploying token: ${config.entityName} - ${config.currency}`);
            console.log(`   Entity ID: ${entity.entityId}`);

            try {
                // Check if token already exists
                const existingAddress = await factory.methods.getTokenAddress(
                    entity.entityId,
                    config.currency
                ).call();

                if (existingAddress !== '0x0000000000000000000000000000000000000000') {
                    console.log(`   ⚠️  Token already exists at: ${existingAddress}`);
                    
                    // Get token info
                    const tokenInfo = await factory.methods.getTokenInfo(existingAddress).call();
                    
                    deployedTokens.push({
                        entityId: entity.entityId,
                        entityName: config.entityName,
                        currency: config.currency,
                        decimals: config.decimals,
                        tokenAddress: existingAddress,
                        totalSupply: tokenInfo.totalSupply
                    });
                    console.log();
                    continue;
                }

                // Deploy token
                const tx = factory.methods.deployToken(
                    entity.entityId,
                    config.currency,
                    config.decimals
                );

                const gas = await tx.estimateGas({ from: account.address });
                console.log(`   ⛽ Estimated gas: ${gas.toString()}`);

                const receipt = await tx.send({
                    from: account.address,
                    gas: gas.toString(),
                    gasPrice: '0'
                });

                // Get token address from event
                let tokenAddress;
                if (receipt.events && receipt.events.TokenDeployed) {
                    tokenAddress = receipt.events.TokenDeployed.returnValues.tokenAddress;
                } else {
                    // Fallback: query by entity and currency
                    tokenAddress = await factory.methods.getTokenAddress(
                        entity.entityId,
                        config.currency
                    ).call();
                }

                console.log(`   ✅ Token deployed successfully!`);
                console.log(`   Token Address: ${tokenAddress}`);
                console.log(`   TX Hash: ${receipt.transactionHash}`);

                deployedTokens.push({
                    entityId: entity.entityId,
                    entityName: config.entityName,
                    currency: config.currency,
                    decimals: config.decimals,
                    tokenAddress: tokenAddress,
                    totalSupply: '0'
                });

            } catch (error) {
                console.error(`   ❌ Deployment failed: ${error.message}`);
            }
            
            console.log();
        }

        // Save deployed tokens
        const tokensPath = path.join(__dirname, 'tokens.json');
        fs.writeFileSync(tokensPath, JSON.stringify(deployedTokens, null, 2));

        console.log('✅ Token deployment complete!');
        console.log(`🪙 Deployed ${deployedTokens.length} tokens`);
        console.log(`💾 Saved to: tokens.json`);
        console.log('\n💡 Next step: node interact_system.js\n');

    } catch (error) {
        console.error('\n❌ Token deployment failed:', error.message);
        if (error.stack) {
            console.error('\nStack trace:');
            console.error(error.stack);
        }
        process.exit(1);
    }
}

// Run if called directly
if (require.main === module) {
    deployTokens();
}

module.exports = { deployTokens };