const { Web3 } = require('web3');
const fs = require('fs');
const path = require('path');

// Configuration
const RPC_URL = process.env.RPC_URL || 'http://localhost:21001';
const PRIVATE_KEY = process.env.PRIVATE_KEY || '0x8f2a55949038a9610f50fb23b5883af3b4ecb3c3bb792cbcefbd1542c692be63';

async function interactWithSystem() {
    try {
        console.log('\n' + '='.repeat(70));
        console.log('TOKENIZED DEPOSIT SYSTEM - INTERACTION DEMO');
        console.log('='.repeat(70));

        // Load deployments
        const factoryDeployment = JSON.parse(
            fs.readFileSync(path.join(__dirname, 'factory_deployment.json'), 'utf8')
        );
        const entities = JSON.parse(
            fs.readFileSync(path.join(__dirname, 'entities.json'), 'utf8')
        );
        const tokens = JSON.parse(
            fs.readFileSync(path.join(__dirname, 'tokens.json'), 'utf8')
        );

        // Load ABIs
        const factoryABI = JSON.parse(
            fs.readFileSync(path.join(__dirname, 'build', 'TokenizedDepositFactory.json'), 'utf8')
        ).abi;
        const tokenABI = JSON.parse(
            fs.readFileSync(path.join(__dirname, 'build', 'TokenizedDeposit.json'), 'utf8')
        ).abi;

        // Connect to Web3
        const web3 = new Web3(RPC_URL);
        const account = web3.eth.accounts.privateKeyToAccount(PRIVATE_KEY);
        web3.eth.accounts.wallet.add(account);

        console.log('\n📡 Network:', RPC_URL);
        console.log('🏭 Factory:', factoryDeployment.address);
        console.log('👤 Account:', account.address);

        // Create factory instance
        const factory = new web3.eth.Contract(factoryABI, factoryDeployment.address);

        // ==========================================
        // 1. QUERY FACTORY STATE
        // ==========================================
        console.log('\n' + '-'.repeat(70));
        console.log('1️⃣  QUERYING FACTORY STATE');
        console.log('-'.repeat(70));

        const entityCount = await factory.methods.getEntityCount().call();
        const tokenCount = await factory.methods.getTokenCount().call();

        console.log(`\n📊 System Overview:`);
        console.log(`   Entities: ${entityCount}`);
        console.log(`   Tokens: ${tokenCount}`);

        // Get all entities
        const allEntities = await factory.methods.getEntities(0, 10).call();
        console.log(`\n🏢 Registered Entities:`);
        for (let i = 0; i < allEntities.ids.length; i++) {
            console.log(`   ${i + 1}. ${allEntities.names[i]}`);
            console.log(`      ID: ${allEntities.ids[i]} | ${allEntities.jurisdictions[i]} | Active: ${allEntities.activeStatuses[i]}`);
        }

        // ==========================================
        // 2. MINT TOKENS (CREATE DEPOSITS)
        // ==========================================
        console.log('\n' + '-'.repeat(70));
        console.log('2️⃣  MINTING TOKENS (Creating Deposits)');
        console.log('-'.repeat(70));

        // Customer addresses
        const customer1 = '0x627306090abaB3A6e1400e9345bC60c78a8BEf57';
        const customer2 = '0xf17f52151EbEF6C7334FAD080c5704D77216b732';

        // Select Barclays GBP token
        const barclaysGBP = tokens.find(t => 
            t.entityName === "Barclays Bank PLC" && t.currency === "GBP"
        );

        if (barclaysGBP) {
            console.log(`\n💰 Minting: ${barclaysGBP.entityName} - ${barclaysGBP.currency}`);
            console.log(`   Token: ${barclaysGBP.tokenAddress}`);

            const token = new web3.eth.Contract(tokenABI, barclaysGBP.tokenAddress);

            // Mint to customer 1
            const amount1 = web3.utils.toWei('100000', 'wei'); // 1000.00 GBP (2 decimals)
            console.log(`\n   Minting £1,000.00 to ${customer1}`);

            try {
                const tx1 = token.methods.mint(customer1, amount1);
                const gas1 = await tx1.estimateGas({ from: account.address });
                const receipt1 = await tx1.send({
                    from: account.address,
                    gas: gas1.toString(),
                    gasPrice: '0'
                });

                console.log(`   ✅ Minted! TX: ${receipt1.transactionHash}`);
            } catch (error) {
                console.log(`   ⚠️  ${error.message}`);
            }

            // Mint to customer 2
            const amount2 = web3.utils.toWei('250000', 'wei'); // 2500.00 GBP
            console.log(`\n   Minting £2,500.00 to ${customer2}`);

            try {
                const tx2 = token.methods.mint(customer2, amount2);
                const gas2 = await tx2.estimateGas({ from: account.address });
                const receipt2 = await tx2.send({
                    from: account.address,
                    gas: gas2.toString(),
                    gasPrice: '0'
                });

                console.log(`   ✅ Minted! TX: ${receipt2.transactionHash}`);
            } catch (error) {
                console.log(`   ⚠️  ${error.message}`);
            }
        }

        // ==========================================
        // 3. CHECK BALANCES VIA FACTORY
        // ==========================================
        console.log('\n' + '-'.repeat(70));
        console.log('3️⃣  CHECKING BALANCES');
        console.log('-'.repeat(70));

        if (barclaysGBP) {
            console.log(`\n💳 Account Balances for ${barclaysGBP.currency}:`);

            const balance1 = await factory.methods.getBalance(
                barclaysGBP.entityId,
                barclaysGBP.currency,
                customer1
            ).call();

            const balance2 = await factory.methods.getBalance(
                barclaysGBP.entityId,
                barclaysGBP.currency,
                customer2
            ).call();

            const formatBalance = (bal) => (Number(bal) / 100).toFixed(2);

            console.log(`   Customer 1: £${formatBalance(balance1)}`);
            console.log(`   Customer 2: £${formatBalance(balance2)}`);

            // Total liability
            const liability = await factory.methods.getEntityLiability(
                barclaysGBP.entityId,
                barclaysGBP.currency
            ).call();

            console.log(`\n📊 Total Liability: £${formatBalance(liability)}`);
        }

        // ==========================================
        // 4. GET ALL BALANCES FOR CUSTOMER
        // ==========================================
        console.log('\n' + '-'.repeat(70));
        console.log('4️⃣  ALL BALANCES FOR CUSTOMER 1');
        console.log('-'.repeat(70));

        const allBalances = await factory.methods.getAllBalances(customer1).call();

        console.log(`\n👤 Customer: ${customer1}`);
        console.log(`\n💼 Holdings:`);
        
        for (let i = 0; i < allBalances.tokens.length; i++) {
            if (allBalances.balances[i] !== '0') {
                const tokenInfo = await factory.methods.getTokenInfo(allBalances.tokens[i]).call();
                const formatted = (Number(allBalances.balances[i]) / 100).toFixed(2);
                console.log(`   ${tokenInfo.entityName} - ${allBalances.currencies[i]}: ${formatted}`);
            }
        }

        // ==========================================
        // 5. GET ENTITY TOKENS
        // ==========================================
        console.log('\n' + '-'.repeat(70));
        console.log('5️⃣  TOKENS BY ENTITY');
        console.log('-'.repeat(70));

        const barclaysEntity = entities.find(e => e.legalName === "Barclays Bank PLC");
        if (barclaysEntity) {
            const entityTokens = await factory.methods.getEntityTokens(barclaysEntity.entityId).call();
            
            console.log(`\n🏦 ${barclaysEntity.legalName} (ID: ${barclaysEntity.entityId})`);
            console.log(`\n📋 Issued Tokens:`);

            for (let i = 0; i < entityTokens.tokenAddresses.length; i++) {
                const supply = (Number(entityTokens.supplies[i]) / 100).toFixed(2);
                console.log(`   ${i + 1}. ${entityTokens.currencies[i]}: ${supply} (${entityTokens.tokenAddresses[i]})`);
            }
        }

        // ==========================================
        // 6. TRANSFER TOKENS
        // ==========================================
        console.log('\n' + '-'.repeat(70));
        console.log('6️⃣  TRANSFERRING TOKENS');
        console.log('-'.repeat(70));

        if (barclaysGBP) {
            const token = new web3.eth.Contract(tokenABI, barclaysGBP.tokenAddress);
            const transferAmount = web3.utils.toWei('50000', 'wei'); // 500.00 GBP

            console.log(`\n💸 Transfer: £500.00 from Customer 1 to Customer 2`);

            try {
                // Note: In production, customer would sign this transaction
                // For demo, we use admin to transfer from customer1
                const approveTx = token.methods.approve(account.address, transferAmount);
                await approveTx.send({
                    from: account.address,
                    gas: await approveTx.estimateGas({ from: account.address }),
                    gasPrice: '0'
                });

                const transferTx = token.methods.transferFrom(customer1, customer2, transferAmount);
                const receipt = await transferTx.send({
                    from: account.address,
                    gas: await transferTx.estimateGas({ from: account.address }),
                    gasPrice: '0'
                });

                console.log(`   ✅ Transfer successful! TX: ${receipt.transactionHash}`);

                // Show new balances
                const newBal1 = await token.methods.balanceOf(customer1).call();
                const newBal2 = await token.methods.balanceOf(customer2).call();

                console.log(`\n   New Balances:`);
                console.log(`   Customer 1: £${(Number(newBal1) / 100).toFixed(2)}`);
                console.log(`   Customer 2: £${(Number(newBal2) / 100).toFixed(2)}`);

            } catch (error) {
                console.log(`   ⚠️  Transfer failed: ${error.message}`);
            }
        }

        // ==========================================
        // 7. BURN TOKENS (REDEEM)
        // ==========================================
        console.log('\n' + '-'.repeat(70));
        console.log('7️⃣  BURNING TOKENS (Redemption)');
        console.log('-'.repeat(70));

        if (barclaysGBP) {
            const token = new web3.eth.Contract(tokenABI, barclaysGBP.tokenAddress);
            const burnAmount = web3.utils.toWei('25000', 'wei'); // 250.00 GBP

            console.log(`\n🔥 Burning £250.00 from Customer 2`);

            try {
                const burnTx = token.methods.burnFrom(customer2, burnAmount);
                const receipt = await burnTx.send({
                    from: account.address,
                    gas: await burnTx.estimateGas({ from: account.address }),
                    gasPrice: '0'
                });

                console.log(`   ✅ Burned! TX: ${receipt.transactionHash}`);

                // Show final state
                const finalBal = await token.methods.balanceOf(customer2).call();
                const finalSupply = await token.methods.totalSupply().call();

                console.log(`\n   Final State:`);
                console.log(`   Customer 2 Balance: £${(Number(finalBal) / 100).toFixed(2)}`);
                console.log(`   Total Supply: £${(Number(finalSupply) / 100).toFixed(2)}`);

            } catch (error) {
                console.log(`   ⚠️  Burn failed: ${error.message}`);
            }
        }

        console.log('\n' + '='.repeat(70));
        console.log('✅ DEMONSTRATION COMPLETE!');
        console.log('='.repeat(70) + '\n');

    } catch (error) {
        console.error('\n❌ Interaction failed:', error.message);
        if (error.stack) {
            console.error('\nStack trace:');
            console.error(error.stack);
        }
        process.exit(1);
    }
}

// Run if called directly
if (require.main === module) {
    interactWithSystem();
}

module.exports = { interactWithSystem };