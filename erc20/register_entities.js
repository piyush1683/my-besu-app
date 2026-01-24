const { Web3 } = require('web3');
const fs = require('fs');
const path = require('path');

// Configuration
const RPC_URL = process.env.RPC_URL || 'http://localhost:21001';
const PRIVATE_KEY = process.env.PRIVATE_KEY || '0x8f2a55949038a9610f50fb23b5883af3b4ecb3c3bb792cbcefbd1542c692be63';

// Sample legal entities to register
const ENTITIES = [
    {
        legalName: "Barclays Bank PLC",
        jurisdiction: "United Kingdom",
        registrationNumber: "GB-1026167",
        entityAdmin: "0xFE3B557E8Fb62b89F4916B721be55cEb828dBd73" // Can be changed
    },
    {
        legalName: "Barclays Capital Inc",
        jurisdiction: "United Kingdom", 
        registrationNumber: "GB-617987",
        entityAdmin: "0xFE3B557E8Fb62b89F4916B721be55cEb828dBd73"
    },
    {
        legalName: "Barclays bank US",
        jurisdiction: "United States",
        registrationNumber: "US-1039502",
        entityAdmin: "0xFE3B557E8Fb62b89F4916B721be55cEb828dBd73"
    }
];

function bigintReplacer(key, value) {
  return typeof value === 'bigint' ? value.toString() : value;
}


async function registerEntities() {
    try {
        console.log('\n📋 Registering Legal Entities...\n');

        // Load factory deployment
        const deploymentPath = path.join(__dirname, 'factory_deployment.json');
        if (!fs.existsSync(deploymentPath)) {
            console.error('❌ Factory not deployed. Run: node deploy_factory.js');
            process.exit(1);
        }
        
        const deployment = JSON.parse(fs.readFileSync(deploymentPath, 'utf8'));
        
        // Load factory ABI
        const artifactPath = path.join(__dirname, 'build', 'TokenizedDepositFactory.json');
        const artifact = JSON.parse(fs.readFileSync(artifactPath, 'utf8'));

        // Connect to Web3
        const web3 = new Web3(RPC_URL);
        const account = web3.eth.accounts.privateKeyToAccount(PRIVATE_KEY);
        web3.eth.accounts.wallet.add(account);

        console.log('📡 Connected to:', RPC_URL);
        console.log('🏭 Factory Address:', deployment.address);
        console.log('👤 Caller:', account.address);
        console.log();

        // Create factory contract instance
        const factory = new web3.eth.Contract(artifact.abi, deployment.address);

        // Register each entity
        const registeredEntities = [];
        
        for (let i = 0; i < ENTITIES.length; i++) {
            const entity = ENTITIES[i];
            console.log(`${i + 1}. Registering: ${entity.legalName}`);
            console.log(`   Jurisdiction: ${entity.jurisdiction}`);
            console.log(`   Registration #: ${entity.registrationNumber}`);

            try {
                // Try to get entity by checking all registered IDs
                // This is more reliable than getEntityId which returns 0 for non-existent
                let alreadyExists = false;
                let existingEntityId = null;
                
                try {
                    const entityCount = await factory.methods.getEntityCount().call();
                    const entityIds = await factory.methods.entityIds(0).call().catch(() => null);
                    
                    // Check if any entity with this name exists
                    for (let j = 1; j <= Number(entityCount); j++) {
                        try {
                            const entityData = await factory.methods.legalEntities(j).call();
                            if (entityData.legalName === entity.legalName && entityData.createdAt !== '0') {
                                alreadyExists = true;
                                existingEntityId = j;
                                console.log(`   ⚠️  Already registered with ID: ${j}`);
                                registeredEntities.push({
                                    entityId: j.toString(),
                                    ...entity,
                                    isActive: entityData.isActive
                                });
                                break;
                            }
                        } catch (err) {
                            // Entity slot doesn't exist, continue
                            continue;
                        }
                    }
                } catch (err) {
                    // No entities exist yet, proceed with registration
                }
                
                if (alreadyExists) {
                    console.log();
                    continue;
                }

                // Register entity
                console.log('   🔄 Registering new entity...');
                const tx = factory.methods.registerLegalEntity(
                    entity.legalName,
                    entity.jurisdiction,
                    entity.registrationNumber,
                    entity.entityAdmin
                );

                const gas = await tx.estimateGas({ from: account.address });
                const receipt = await tx.send({
                    from: account.address,
                    gas: gas.toString(),
                    gasPrice: '0'
                });

                // Get entity ID from event
                let entityId;
                if (receipt.events && receipt.events.LegalEntityRegistered) {
                    entityId = receipt.events.LegalEntityRegistered.returnValues.entityId;
                } else {
                    // Fallback: query by name
                    entityId = await factory.methods.getEntityId(entity.legalName).call();
                }

                console.log(`   ✅ Registered successfully!`);
                console.log(`   Entity ID: ${entityId}`);
                console.log(`   TX Hash: ${receipt.transactionHash}`);

                registeredEntities.push({
                    entityId: entityId,
                    ...entity,
                    isActive: true
                });

            } catch (error) {
                console.error(`   ❌ Registration failed: ${error.message}`);
            }
            
            console.log();
        }

        // Save registered entities
        const entitiesPath = path.join(__dirname, 'entities.json');
        fs.writeFileSync(entitiesPath, JSON.stringify(registeredEntities, bigintReplacer, 2));

        console.log('✅ Registration complete!');
        console.log(`📄 Registered ${registeredEntities.length} entities`);
        console.log(`💾 Saved to: entities.json`);
        console.log('\n💡 Next step: node deploy_tokens.js\n');

    } catch (error) {
        console.error('\n❌ Registration failed:', error.message);
        if (error.stack) {
            console.error('\nStack trace:');
            console.error(error.stack);
        }
        process.exit(1);
    }
}

// Run if called directly
if (require.main === module) {
    registerEntities();
}

module.exports = { registerEntities };