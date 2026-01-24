const { Web3 } = require('web3');
const fs = require('fs');

// Configuration
const RPC_URL = 'http://localhost:21001';
const PRIVATE_KEY = '0x8f2a55949038a9610f50fb23b5883af3b4ecb3c3bb792cbcefbd1542c692be63';

// Test accounts (from Besu genesis)
const ACCOUNTS = {
    bank: '0xFE3B557E8Fb62b89F4916B721be55cEb828dBd73', // Bank/Deployer
    alice: '0x627306090abaB3A6e1400e9345bC60c78a8BEf57', // Customer 1
    bob: '0xf17f52151EbEF6C7334FAD080c5704D77216b732'  // Customer 2
};

// Entities and currencies to test
const TEST_TOKENS = [
    { entity: 'Barclays UK', currency: 'GBP', decimals: 2 },
    { entity: 'Barclays UK', currency: 'USD', decimals: 2 },
    { entity: 'Barclays Ireland', currency: 'EUR', decimals: 2 },
    { entity: 'HSBC Singapore', currency: 'SGD', decimals: 2 }
];

// Helper to format amount with decimals
function formatAmount(amount, decimals) {
    return (Number(amount) / Math.pow(10, decimals)).toFixed(decimals);
}

// Helper to parse amount with decimals
function parseAmount(amount, decimals) {
    return Math.floor(parseFloat(amount) * Math.pow(10, decimals));
}

// Deploy a token contract
async function deployToken(web3, account, entity, currency, decimals) {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`🚀 DEPLOYING: ${entity} - ${currency}`);
    console.log('='.repeat(60));

    // Load artifact
    const artifact = JSON.parse(fs.readFileSync('artifacts/TokenizedDeposit.json', 'utf8'));

    // Create contract
    const contract = new web3.eth.Contract(artifact.abi);
    const tokenName = `${entity} ${currency}`;
    const tokenSymbol = currency;

    const deployTx = contract.deploy({
        data: artifact.bytecode,
        arguments: [tokenName, tokenSymbol, account.address]
    });

    const gas = await deployTx.estimateGas({ from: account.address });
    const nonce = await web3.eth.getTransactionCount(account.address, 'pending');

    const tx = {
        from: account.address,
        data: deployTx.encodeABI(),
        gas: gas.toString(),
        gasPrice: '0',
        nonce: nonce
    };

    const signedTx = await account.signTransaction(tx);
    const receipt = await web3.eth.sendSignedTransaction(signedTx.rawTransaction);

    console.log('✅ Deployed!');
    console.log('   Address:', receipt.contractAddress);
    console.log('   TX:', receipt.transactionHash);

    return {
        entity,
        currency,
        decimals,
        address: receipt.contractAddress,
        contract: new web3.eth.Contract(artifact.abi, receipt.contractAddress)
    };
}

// Test token operations
async function testToken(web3, account, token, customer1, customer2) {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`🧪 TESTING: ${token.entity} - ${token.currency}`);
    console.log('='.repeat(60));

    try {
        // 1. Mint tokens to Alice (Customer deposits money)
        console.log('\n📝 Step 1: Alice deposits - Minting tokens to Alice...');
        const mintAmount1 = parseAmount('1000.00', token.decimals);
        
        let tx = token.contract.methods.mint(customer1, mintAmount1.toString());
        let gas = await tx.estimateGas({ from: account.address });
        let receipt = await tx.send({ from: account.address, gas: gas, gasPrice: '0' });
        
        let balance = await token.contract.methods.balanceOf(customer1).call();
        console.log(`   ✅ Alice deposited: ${formatAmount(balance, token.decimals)} ${token.currency}`);
        console.log(`   TX: ${receipt.transactionHash}`);

        // 2. Mint tokens to Bob (Customer deposits money)
        console.log('\n📝 Step 2: Bob deposits - Minting tokens to Bob...');
        const mintAmount2 = parseAmount('500.00', token.decimals);
        
        tx = token.contract.methods.mint(customer2, mintAmount2.toString());
        gas = await tx.estimateGas({ from: account.address });
        receipt = await tx.send({ from: account.address, gas: gas, gasPrice: '0' });
        
        balance = await token.contract.methods.balanceOf(customer2).call();
        console.log(`   ✅ Bob deposited: ${formatAmount(balance, token.decimals)} ${token.currency}`);

        // 3. Check total supply (Total bank liability)
        console.log('\n📊 Step 3: Checking total bank liability...');
        let totalSupply = await token.contract.methods.totalSupply().call();
        console.log(`   📈 Total ${token.entity} ${token.currency} liability: ${formatAmount(totalSupply, token.decimals)}`);

        // 4. Check individual balances
        console.log('\n📊 Step 4: Checking customer balances...');
        const aliceBalance = await token.contract.methods.balanceOf(customer1).call();
        const bobBalance = await token.contract.methods.balanceOf(customer2).call();
        console.log(`   💰 Alice has: ${formatAmount(aliceBalance, token.decimals)} ${token.currency}`);
        console.log(`   💰 Bob has: ${formatAmount(bobBalance, token.decimals)} ${token.currency}`);

        // 5. Mint more to Bank account, then transfer to Alice
        console.log('\n💸 Step 5: Bank transfers tokens to Alice...');
        const bankMintAmount = parseAmount('300.00', token.decimals);
        
        // Mint to bank
        tx = token.contract.methods.mint(account.address, bankMintAmount.toString());
        gas = await tx.estimateGas({ from: account.address });
        await tx.send({ from: account.address, gas: gas, gasPrice: '0' });
        
        console.log(`   ✅ Bank minted ${formatAmount(bankMintAmount, token.decimals)} ${token.currency} to itself`);
        
        // Transfer from bank to Alice
        const transferAmount = parseAmount('300.00', token.decimals);
        tx = token.contract.methods.transfer(customer1, transferAmount.toString());
        gas = await tx.estimateGas({ from: account.address });
        receipt = await tx.send({ from: account.address, gas: gas, gasPrice: '0' });
        
        const newAliceBalance = await token.contract.methods.balanceOf(customer1).call();
        console.log(`   ✅ Bank transferred ${formatAmount(transferAmount, token.decimals)} ${token.currency} to Alice`);
        console.log(`   💰 Alice now has: ${formatAmount(newAliceBalance, token.decimals)} ${token.currency}`);

        // 6. Burn tokens from Alice (Customer withdraws)
        console.log('\n🔥 Step 6: Alice withdraws - Burning tokens from Alice...');
        const burnAmount = parseAmount('200.00', token.decimals);
        
        tx = token.contract.methods.burnFrom(customer1, burnAmount.toString());
        gas = await tx.estimateGas({ from: account.address });
        receipt = await tx.send({ from: account.address, gas: gas, gasPrice: '0' });
        
        const finalAliceBalance = await token.contract.methods.balanceOf(customer1).call();
        const newTotalSupply = await token.contract.methods.totalSupply().call();
        
        console.log(`   ✅ Alice withdrew ${formatAmount(burnAmount, token.decimals)} ${token.currency}`);
        console.log(`   💰 Alice now has: ${formatAmount(finalAliceBalance, token.decimals)} ${token.currency}`);
        console.log(`   📉 New total liability: ${formatAmount(newTotalSupply, token.decimals)} ${token.currency}`);

        // 7. Burn tokens from Bob (Customer withdraws)
        console.log('\n🔥 Step 7: Bob withdraws - Burning tokens from Bob...');
        const bobBurnAmount = parseAmount('100.00', token.decimals);
        
        tx = token.contract.methods.burnFrom(customer2, bobBurnAmount.toString());
        gas = await tx.estimateGas({ from: account.address });
        receipt = await tx.send({ from: account.address, gas: gas, gasPrice: '0' });
        
        const finalBobBalance = await token.contract.methods.balanceOf(customer2).call();
        
        console.log(`   ✅ Bob withdrew ${formatAmount(bobBurnAmount, token.decimals)} ${token.currency}`);
        console.log(`   💰 Bob now has: ${formatAmount(finalBobBalance, token.decimals)} ${token.currency}`);

        // 8. Final summary
        console.log(`\n📋 FINAL STATE FOR ${token.entity} - ${token.currency}:`);
        console.log('   ─────────────────────────────────────────────────');
        const finalAlice = await token.contract.methods.balanceOf(customer1).call();
        const finalBob = await token.contract.methods.balanceOf(customer2).call();
        const finalBank = await token.contract.methods.balanceOf(account.address).call();
        const finalSupply = await token.contract.methods.totalSupply().call();
        
        console.log(`   Alice (Customer):    ${formatAmount(finalAlice, token.decimals)} ${token.currency}`);
        console.log(`   Bob (Customer):      ${formatAmount(finalBob, token.decimals)} ${token.currency}`);
        console.log(`   Bank (Unallocated):  ${formatAmount(finalBank, token.decimals)} ${token.currency}`);
        console.log(`   ─────────────────────────────────────────────────`);
        console.log(`   Total Liability:     ${formatAmount(finalSupply, token.decimals)} ${token.currency}`);
        console.log(`   Contract Address:    ${token.address}`);

        return {
            entity: token.entity,
            currency: token.currency,
            finalBalances: {
                alice: formatAmount(finalAlice, token.decimals),
                bob: formatAmount(finalBob, token.decimals),
                bank: formatAmount(finalBank, token.decimals),
                totalSupply: formatAmount(finalSupply, token.decimals)
            }
        };

    } catch (error) {
        console.error(`\n   ❌ Error: ${error.message}`);
        throw error;
    }
}

// Main test function
async function runTests() {
    console.log('\n' + '='.repeat(60));
    console.log('🧪 MULTI-ENTITY MULTI-CURRENCY TOKEN TESTING');
    console.log('='.repeat(60));
    console.log(`\n📡 RPC: ${RPC_URL}`);
    console.log(`🏦 Bank (Deployer): ${ACCOUNTS.bank}`);
    console.log(`👤 Alice (Customer 1): ${ACCOUNTS.alice}`);
    console.log(`👤 Bob (Customer 2): ${ACCOUNTS.bob}`);

    try {
        // Check artifact exists
        if (!fs.existsSync('artifacts/TokenizedDeposit.json')) {
            console.error('\n❌ Artifact not found. Run: npm run compile\n');
            process.exit(1);
        }

        // Connect to Besu
        const web3 = new Web3(RPC_URL);
        const account = web3.eth.accounts.privateKeyToAccount(PRIVATE_KEY);
        web3.eth.accounts.wallet.add(account);
        web3.eth.defaultAccount = account.address;

        const blockNumber = await web3.eth.getBlockNumber();
        console.log(`✅ Connected! Block: ${blockNumber}\n`);

        // Deploy all tokens
        console.log('🚀 Deploying tokens for all entity-currency pairs...\n');
        const deployedTokens = [];
        for (const tokenConfig of TEST_TOKENS) {
            const token = await deployToken(
                web3,
                account,
                tokenConfig.entity,
                tokenConfig.currency,
                tokenConfig.decimals
            );
            deployedTokens.push(token);
            
            // Small delay between deployments
            await new Promise(resolve => setTimeout(resolve, 500));
        }

        console.log(`\n✅ All ${deployedTokens.length} tokens deployed!\n`);
        console.log('⏸️  Pausing 2 seconds before starting tests...\n');
        await new Promise(resolve => setTimeout(resolve, 2000));

        // Test each token
        const testResults = [];
        for (const token of deployedTokens) {
            const result = await testToken(web3, account, token, ACCOUNTS.alice, ACCOUNTS.bob);
            testResults.push(result);
            
            // Small delay between tests
            await new Promise(resolve => setTimeout(resolve, 1000));
        }

        // Overall summary
        console.log(`\n${'='.repeat(60)}`);
        console.log('🎉 ALL TESTS COMPLETED SUCCESSFULLY!');
        console.log('='.repeat(60));
        console.log(`\n📊 SUMMARY:`);
        console.log(`   Entities tested: ${new Set(deployedTokens.map(t => t.entity)).size}`);
        console.log(`   Currencies tested: ${deployedTokens.length}`);
        console.log(`\n   Operations per token:`);
        console.log(`     ✅ Mint to Alice (deposit)`);
        console.log(`     ✅ Mint to Bob (deposit)`);
        console.log(`     ✅ Bank transfer to customer`);
        console.log(`     ✅ Burn from Alice (withdrawal)`);
        console.log(`     ✅ Burn from Bob (withdrawal)`);
        console.log(`     ✅ Balance checks`);
        console.log(`     ✅ Total supply tracking`);

        console.log(`\n📋 DEPLOYED CONTRACTS:`);
        console.log('   ─────────────────────────────────────────────────');
        deployedTokens.forEach(t => {
            console.log(`   ${t.entity.padEnd(20)} ${t.currency}: ${t.address}`);
        });

        console.log(`\n💰 FINAL BALANCES:`);
        console.log('   ─────────────────────────────────────────────────');
        testResults.forEach(r => {
            console.log(`   ${r.entity} - ${r.currency}:`);
            console.log(`      Alice: ${r.finalBalances.alice} | Bob: ${r.finalBalances.bob} | Total: ${r.finalBalances.totalSupply}`);
        });

        // Save results
        const results = {
            testDate: new Date().toISOString(),
            rpcUrl: RPC_URL,
            bank: ACCOUNTS.bank,
            customers: {
                alice: ACCOUNTS.alice,
                bob: ACCOUNTS.bob
            },
            tokens: deployedTokens.map(t => ({
                entity: t.entity,
                currency: t.currency,
                decimals: t.decimals,
                address: t.address
            })),
            finalBalances: testResults
        };
        fs.writeFileSync('test-results.json', JSON.stringify(results, null, 2));
        console.log(`\n💾 Test results saved to: test-results.json\n`);

    } catch (error) {
        console.error('\n' + '='.repeat(60));
        console.error('❌ TEST FAILED');
        console.error('='.repeat(60));
        console.error(`\nError: ${error.message}\n`);
        if (error.stack) {
            console.error(error.stack);
        }
        process.exit(1);
    }
}

// Run tests
console.log('\n⏳ Starting tests in 2 seconds...');
setTimeout(() => {
    runTests();
}, 2000);