const { Web3 } = require('web3');
const fs = require('fs');
const path = require('path');

// Configuration
const RPC_URL = process.env.RPC_URL || 'http://localhost:21001';
const PRIVATE_KEY = process.env.PRIVATE_KEY || '0x8f2a55949038a9610f50fb23b5883af3b4ecb3c3bb792cbcefbd1542c692be63';

async function deployFactory() {
    try {
        console.log('\n🚀 Deploying TokenizedDepositFactory contract...\n');

        // Check if already deployed
        const deploymentPath = path.join(__dirname, 'factory_deployment.json');
        if (fs.existsSync(deploymentPath)) {
            const existing = JSON.parse(fs.readFileSync(deploymentPath, 'utf8'));
            console.log('⚠️  Factory already deployed at:', existing.address);
            console.log('   Delete factory_deployment.json to deploy a new contract\n');
            return existing;
        }

        // Load artifact
        const artifactPath = path.join(__dirname, 'build', 'TokenizedDepositFactory.json');
        if (!fs.existsSync(artifactPath)) {
            console.error('❌ Artifact not found at:', artifactPath);
            console.error('   Run: node compile.js');
            process.exit(1);
        }
        const artifact = JSON.parse(fs.readFileSync(artifactPath, 'utf8'));

        // Connect to Web3
        const web3 = new Web3(RPC_URL);
        const account = web3.eth.accounts.privateKeyToAccount(PRIVATE_KEY);
        web3.eth.accounts.wallet.add(account);

        console.log('📡 Connected to:', RPC_URL);
        console.log('👤 Deploying from:', account.address);

        // Deploy Factory
        const contract = new web3.eth.Contract(artifact.abi);
        const deployTx = contract.deploy({
            data: '0x' + artifact.bytecode,
            arguments: [account.address] // Admin address
        });

        const gas = await deployTx.estimateGas({ from: account.address });
        console.log('⛽ Estimated gas:', gas.toString());

        console.log('\n⏳ Deploying contract...');
        const receipt = await deployTx.send({
            from: account.address,
            gas: gas.toString(),
            gasPrice: '0'
        });

        // Get contract address
        const contractAddress = receipt.options?.address || receipt.contractAddress || receipt._address;
        const txHash = receipt.transactionHash || receipt.hash;

        if (!contractAddress) {
            console.error('\n❌ Error: Could not get contract address from receipt');
            console.log('Receipt:', JSON.stringify(receipt, null, 2));
            process.exit(1);
        }

        // Save deployment
        const deployment = {
            address: contractAddress,
            txHash: txHash || 'unknown',
            deployer: account.address,
            admin: account.address,
            deployedAt: new Date().toISOString(),
            network: RPC_URL
        };
        fs.writeFileSync(deploymentPath, JSON.stringify(deployment, null, 2));

        console.log('\n✅ Factory deployed successfully!');
        console.log('📍 Address:', contractAddress);
        if (txHash) console.log('🔗 TX Hash:', txHash);
        console.log('👑 Admin:', account.address);
        console.log('\n💡 Next steps:');
        console.log('   1. node register_entities.js - Register legal entities');
        console.log('   2. node deploy_tokens.js - Deploy tokens for entities\n');

        return deployment;

    } catch (error) {
        console.error('\n❌ Deployment failed:', error.message);
        if (error.stack) {
            console.error('\nStack trace:');
            console.error(error.stack);
        }
        process.exit(1);
    }
}

// Run if called directly
if (require.main === module) {
    deployFactory();
}

module.exports = { deployFactory };