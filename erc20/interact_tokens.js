const { Web3 } = require('web3');
const fs = require('fs');
const path = require('path');

// Configuration
const RPC_URL = process.env.RPC_URL || 'http://localhost:21001';
const PRIVATE_KEY = process.env.PRIVATE_KEY || '0x8f2a55949038a9610f50fb23b5883af3b4ecb3c3bb792cbcefbd1542c692be63';

// Initialize Web3
const web3 = new Web3(RPC_URL);

// Load TokenizedDepositToken ABI (you'll need to compile this)
function getTokenABI() {
    try {
        const artifactsPath = path.join(__dirname, 'artifacts', 'TokenizedDepositToken.json');
        if (fs.existsSync(artifactsPath)) {
            const artifact = JSON.parse(fs.readFileSync(artifactsPath, 'utf8'));
            return artifact.abi;
        }
        console.error('TokenizedDepositToken ABI not found');
        return null;
    } catch (error) {
        console.error('Error loading token ABI:', error);
        return null;
    }
}

async function demonstrateInteractions() {
    try {
        console.log('='.repeat(60));
        console.log('INTERACTING WITH TOKENIZED DEPOSITS');
        console.log('='.repeat(60));
        
        // Load deployment info
        const tokensPath = path.join(__dirname, 'tokens.json');
        if (!fs.existsSync(tokensPath)) {
            console.error('❌ Tokens not found. Please run 3_deploy_tokens.js first.');
            process.exit(1);
        }
        
        const tokens = JSON.parse(fs.readFileSync(tokensPath, 'utf8'));
        const tokenABI = getTokenABI();
        
        if (!tokenABI) {
            console.error('❌ Token ABI not found. Please compile TokenizedDepositToken contract.');
            process.exit(1);
        }
        
        // Get account
        const account = web3.eth.accounts.privateKeyToAccount(PRIVATE_KEY);
        web3.eth.accounts.wallet.add(account);
        
        // Example customer address (for demo, using a different address)
        const customerAddress = '0x627306090abaB3A6e1400e9345bC60c78a8BEf57';
        
        // Select first token for demo (Barclays UK GBP)
        const ukGbpToken = tokens.find(t => 
            t.entityName === "Barclays Bank UK PLC" && t.currency === "GBP"
        );
        
        if (!ukGbpToken) {
            console.error('❌ UK GBP token not found');
            process.exit(1);
        }
        
        console.log('\n📍 Using token:', ukGbpToken.entityName, '-', ukGbpToken.currency);
        console.log('   Token Address:', ukGbpToken.tokenAddress);
        
        // Create token contract instance
        const token = new web3.eth.Contract(tokenABI, ukGbpToken.tokenAddress);
        
        // 1. Verify customer (KYC)
        console.log('\n' + '-'.repeat(60));
        console.log('1️⃣  VERIFYING CUSTOMER (KYC)');
        console.log('   Customer:', customerAddress);
        
        try {
            const isVerified = await token.methods.verifiedCustomers(customerAddress).call();
            
            if (!isVerified) {
                const tx = token.methods.verifyCustomer(customerAddress, "United Kingdom");
                const gas = await tx.estimateGas({ from: account.address });
                
                const receipt = await tx.send({
                    from: account.address,
                    gas: gas,
                    gasPrice: '0'
                });
                
                console.log('   ✅ Customer verified!');
                console.log('   Transaction:', receipt.transactionHash);
            } else {
                console.log('   ✅ Customer already verified');
            }
        } catch (error) {
            console.error('   ❌ Verification failed:', error.message);
        }
        
        // 2. Mint tokens (create deposit)
        console.log('\n' + '-'.repeat(60));
        console.log('2️⃣  MINTING TOKENS (Creating Deposit)');
        console.log('   Amount: £1,000.00 GBP');
        
        try {
            const mintAmount = web3.utils.toWei('100000', 'wei'); // 1000.00 with 2 decimals
            const tx = token.methods.mint(
                customerAddress,
                mintAmount,
                'DEP-2024-001' // External reference
            );
            
            const gas = await tx.estimateGas({ from: account.address });
            
            const receipt = await tx.send({
                from: account.address,
                gas: gas,
                gasPrice: '0'
            });
            
            console.log('   ✅ Tokens minted!');
            console.log('   Transaction:', receipt.transactionHash);
            console.log('   Gas used:', receipt.gasUsed.toString());
        } catch (error) {
            console.error('   ❌ Minting failed:', error.message);
        }
        
        // 3. Check balance
        console.log('\n' + '-'.repeat(60));
        console.log('3️⃣  CHECKING BALANCE');
        
        try {
            const balance = await token.methods.balanceOf(customerAddress).call();
            const decimals = await token.methods.decimals().call();
            const formattedBalance = (Number(balance) / Math.pow(10, Number(decimals))).toFixed(2);
            
            console.log('   Customer balance:', formattedBalance, ukGbpToken.currency);
            
            // Check total supply (entity liability)
            const totalSupply = await token.methods.totalSupply().call();
            const formattedSupply = (Number(totalSupply) / Math.pow(10, Number(decimals))).toFixed(2);
            console.log('   Total liability:', formattedSupply, ukGbpToken.currency);
        } catch (error) {
            console.error('   ❌ Balance check failed:', error.message);
        }
        
        // 4. Transfer tokens
        console.log('\n' + '-'.repeat(60));
        console.log('4️⃣  TRANSFERRING TOKENS');
        
        const recipientAddress = '0xf17f52151EbEF6C7334FAD080c5704D77216b732';
        
        try {
            // First verify recipient
            const recipientVerified = await token.methods.verifiedCustomers(recipientAddress).call();
            if (!recipientVerified) {
                console.log('   Verifying recipient...');
                const verifyTx = token.methods.verifyCustomer(recipientAddress, "United Kingdom");
                await verifyTx.send({
                    from: account.address,
                    gas: await verifyTx.estimateGas({ from: account.address }),
                    gasPrice: '0'
                });
            }
            
            // Transfer using the deployer's authority (in real scenario, customer would sign)
            const transferAmount = web3.utils.toWei('25000', 'wei'); // 250.00 GBP
            console.log('   Transferring £250.00 GBP');
            
            // For demo, we'll use transferFrom since we're admin
            // First approve
            const approveTx = token.methods.approve(account.address, transferAmount);
            await approveTx.send({
                from: account.address,
                gas: await approveTx.estimateGas({ from: account.address }),
                gasPrice: '0'
            });
            
            const transferTx = token.methods.transferFrom(
                customerAddress,
                recipientAddress,
                transferAmount
            );
            
            const gas = await transferTx.estimateGas({ from: account.address });
            const receipt = await transferTx.send({
                from: account.address,
                gas: gas,
                gasPrice: '0'
            });
            
            console.log('   ✅ Transfer successful!');
            console.log('   Transaction:', receipt.transactionHash);
            
            // Check new balances
            const senderBalance = await token.methods.balanceOf(customerAddress).call();
            const recipientBalance = await token.methods.balanceOf(recipientAddress).call();
            const decimals = await token.methods.decimals().call();
            
            console.log('   Sender balance:', (Number(senderBalance) / Math.pow(10, Number(decimals))).toFixed(2), ukGbpToken.currency);
            console.log('   Recipient balance:', (Number(recipientBalance) / Math.pow(10, Number(decimals))).toFixed(2), ukGbpToken.currency);
        } catch (error) {
            console.error('   ❌ Transfer failed:', error.message);
        }
        
        // 5. Burn tokens (redeem deposit)
        console.log('\n' + '-'.repeat(60));
        console.log('5️⃣  BURNING TOKENS (Redeeming Deposit)');
        console.log('   Amount: £500.00 GBP');
        
        try {
            const burnAmount = web3.utils.toWei('50000', 'wei'); // 500.00 with 2 decimals
            const tx = token.methods.burnWithReference(
                customerAddress,
                burnAmount,
                'WD-2024-001' // Withdrawal reference
            );
            
            const gas = await tx.estimateGas({ from: account.address });
            
            const receipt = await tx.send({
                from: account.address,
                gas: gas,
                gasPrice: '0'
            });
            
            console.log('   ✅ Tokens burned!');
            console.log('   Transaction:', receipt.transactionHash);
            
            // Check final balance
            const finalBalance = await token.methods.balanceOf(customerAddress).call();
            const decimals = await token.methods.decimals().call();
            const formattedBalance = (Number(finalBalance) / Math.pow(10, Number(decimals))).toFixed(2);
            
            console.log('   Final balance:', formattedBalance, ukGbpToken.currency);
            
            // Check total supply
            const totalSupply = await token.methods.totalSupply().call();
            const formattedSupply = (Number(totalSupply) / Math.pow(10, Number(decimals))).toFixed(2);
            console.log('   Total liability:', formattedSupply, ukGbpToken.currency);
        } catch (error) {
            console.error('   ❌ Burning failed:', error.message);
        }
        
        // 6. Get transaction history
        console.log('\n' + '-'.repeat(60));
        console.log('6️⃣  TRANSACTION HISTORY');
        
        try {
            const txCount = await token.methods.getTransactionCount().call();
            console.log('   Total transactions:', txCount);
            
            if (Number(txCount) > 0) {
                console.log('\n   Recent transactions:');
                const recentCount = Math.min(Number(txCount), 5);
                for (let i = Number(txCount) - recentCount; i < Number(txCount); i++) {
                    const tx = await token.methods.getTransaction(i).call();
                    console.log(`   [${i}] ${tx.txType}: ${tx.amount} (${new Date(Number(tx.timestamp) * 1000).toISOString()})`);
                }
            }
        } catch (error) {
            console.error('   ❌ History retrieval failed:', error.message);
        }
        
        console.log('\n' + '='.repeat(60));
        console.log('✅ DEMONSTRATION COMPLETE!');
        console.log('='.repeat(60));
        
    } catch (error) {
        console.error('\n❌ Interaction failed:', error.message || error);
        if (error.stack) {
            console.error(error.stack);
        }
        process.exit(1);
    }
}

// Run interactions
demonstrateInteractions();