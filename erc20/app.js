console.log('app.js loading...');

// Wait for both DOM and Web3 to be ready
let web3Ready = false;
let domReady = false;

function checkAndInitialize() {
    console.log('Checking initialization: web3Ready=' + web3Ready + ', domReady=' + domReady);
    if (web3Ready && domReady) {
        console.log('Both ready, initializing app...');
        initializeApp();
    }
}

// Check for Web3
(function() {
    const checkWeb3 = setInterval(function() {
        if (typeof Web3 !== 'undefined') {
            clearInterval(checkWeb3);
            console.log('Web3 loaded successfully');
            web3Ready = true;
            checkAndInitialize();
        }
    }, 100);

    setTimeout(function() {
        if (typeof Web3 === 'undefined') {
            clearInterval(checkWeb3);
            alert('Failed to load Web3. Please refresh the page.');
        }
    }, 5000);
})();

// Check for DOM
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() {
        console.log('DOM loaded');
        domReady = true;
        checkAndInitialize();
    });
} else {
    console.log('DOM already loaded');
    domReady = true;
    checkAndInitialize();
}

function initializeApp() {
    console.log('initializeApp called');
    
    // Global variables
    let web3;
    let account;
    let factory;
    let entities = [];
    let tokens = [];

    // Load saved settings from localStorage
    console.log('Loading saved settings from localStorage...');
    const savedRpcUrl = localStorage.getItem('rpcUrl');
    const savedPrivateKey = localStorage.getItem('privateKey');
    const savedFactoryAddress = localStorage.getItem('factoryAddress');
    
    if (savedRpcUrl) {
        document.getElementById('rpcUrl').value = savedRpcUrl;
        console.log('Loaded saved RPC URL:', savedRpcUrl);
    }
    if (savedPrivateKey) {
        document.getElementById('privateKey').value = savedPrivateKey;
        console.log('Loaded saved private key (length:', savedPrivateKey.length, ')');
    }
    if (savedFactoryAddress) {
        document.getElementById('factoryAddress').value = savedFactoryAddress;
        console.log('Loaded saved factory address:', savedFactoryAddress);
    }

    const FACTORY_ABI = [
        {"inputs":[{"internalType":"address","name":"_admin","type":"address"}],"stateMutability":"nonpayable","type":"constructor"},
        {"anonymous":false,"inputs":[{"indexed":true,"internalType":"address","name":"account","type":"address"},{"indexed":false,"internalType":"bool","name":"authorized","type":"bool"}],"name":"AuthorizationChanged","type":"event"},
        {"anonymous":false,"inputs":[{"indexed":true,"internalType":"uint256","name":"entityId","type":"uint256"},{"indexed":false,"internalType":"bool","name":"isActive","type":"bool"}],"name":"EntityStatusChanged","type":"event"},
        {"anonymous":false,"inputs":[{"indexed":true,"internalType":"uint256","name":"entityId","type":"uint256"},{"indexed":false,"internalType":"string","name":"legalName","type":"string"},{"indexed":false,"internalType":"string","name":"jurisdiction","type":"string"},{"indexed":false,"internalType":"address","name":"entityAdmin","type":"address"}],"name":"LegalEntityRegistered","type":"event"},
        {"anonymous":false,"inputs":[{"indexed":true,"internalType":"uint256","name":"entityId","type":"uint256"},{"indexed":false,"internalType":"string","name":"currency","type":"string"},{"indexed":false,"internalType":"address","name":"tokenAddress","type":"address"},{"indexed":false,"internalType":"uint8","name":"decimals","type":"uint8"}],"name":"TokenDeployed","type":"event"},
        {"inputs":[],"name":"admin","outputs":[{"internalType":"address","name":"","type":"address"}],"stateMutability":"view","type":"function"},
        {"inputs":[{"internalType":"address","name":"","type":"address"}],"name":"authorized","outputs":[{"internalType":"bool","name":"","type":"bool"}],"stateMutability":"view","type":"function"},
        {"inputs":[{"internalType":"uint256","name":"","type":"uint256"}],"name":"allTokens","outputs":[{"internalType":"address","name":"","type":"address"}],"stateMutability":"view","type":"function"},
        {"inputs":[{"internalType":"uint256","name":"","type":"uint256"}],"name":"entityIds","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},
        {"inputs":[{"internalType":"uint256","name":"","type":"uint256"}],"name":"legalEntities","outputs":[{"internalType":"string","name":"legalName","type":"string"},{"internalType":"string","name":"jurisdiction","type":"string"},{"internalType":"string","name":"registrationNumber","type":"string"},{"internalType":"address","name":"entityAdmin","type":"address"},{"internalType":"bool","name":"isActive","type":"bool"},{"internalType":"uint256","name":"createdAt","type":"uint256"}],"stateMutability":"view","type":"function"},
        {"inputs":[{"internalType":"uint256","name":"","type":"uint256"},{"internalType":"string","name":"","type":"string"}],"name":"entityTokens","outputs":[{"internalType":"address","name":"tokenAddress","type":"address"},{"internalType":"uint256","name":"entityId","type":"uint256"},{"internalType":"string","name":"currency","type":"string"},{"internalType":"uint8","name":"decimals","type":"uint8"},{"internalType":"uint256","name":"deployedAt","type":"uint256"},{"internalType":"bool","name":"exists","type":"bool"}],"stateMutability":"view","type":"function"},
        {"inputs":[],"name":"nextEntityId","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},
        {"inputs":[{"internalType":"address","name":"","type":"address"}],"name":"tokenRegistry","outputs":[{"internalType":"address","name":"tokenAddress","type":"address"},{"internalType":"uint256","name":"entityId","type":"uint256"},{"internalType":"string","name":"currency","type":"string"},{"internalType":"uint8","name":"decimals","type":"uint8"},{"internalType":"uint256","name":"deployedAt","type":"uint256"},{"internalType":"bool","name":"exists","type":"bool"}],"stateMutability":"view","type":"function"},
        {"inputs":[{"internalType":"string","name":"legalName","type":"string"},{"internalType":"string","name":"jurisdiction","type":"string"},{"internalType":"string","name":"registrationNumber","type":"string"},{"internalType":"address","name":"entityAdmin","type":"address"}],"name":"registerLegalEntity","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"nonpayable","type":"function"},
        {"inputs":[{"internalType":"uint256","name":"entityId","type":"uint256"},{"internalType":"bool","name":"isActive","type":"bool"}],"name":"setEntityStatus","outputs":[],"stateMutability":"nonpayable","type":"function"},
        {"inputs":[{"internalType":"uint256","name":"entityId","type":"uint256"},{"internalType":"string","name":"currency","type":"string"},{"internalType":"uint8","name":"decimals","type":"uint8"}],"name":"deployToken","outputs":[{"internalType":"address","name":"","type":"address"}],"stateMutability":"nonpayable","type":"function"},
        {"inputs":[{"internalType":"uint256","name":"entityId","type":"uint256"},{"internalType":"string","name":"currency","type":"string"}],"name":"getTokenAddress","outputs":[{"internalType":"address","name":"","type":"address"}],"stateMutability":"view","type":"function"},
        {"inputs":[{"internalType":"string","name":"legalName","type":"string"}],"name":"getEntityId","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},
        {"inputs":[{"internalType":"uint256","name":"entityId","type":"uint256"},{"internalType":"string","name":"currency","type":"string"}],"name":"getEntityLiability","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},
        {"inputs":[{"internalType":"uint256","name":"entityId","type":"uint256"},{"internalType":"string","name":"currency","type":"string"},{"internalType":"address","name":"account","type":"address"}],"name":"getBalance","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},
        {"inputs":[{"internalType":"address","name":"account","type":"address"}],"name":"getAllBalances","outputs":[{"internalType":"address[]","name":"tokens","type":"address[]"},{"internalType":"uint256[]","name":"balances","type":"uint256[]"},{"internalType":"string[]","name":"currencies","type":"string[]"}],"stateMutability":"view","type":"function"},
        {"inputs":[{"internalType":"address","name":"tokenAddress","type":"address"}],"name":"getTokenInfo","outputs":[{"internalType":"uint256","name":"entityId","type":"uint256"},{"internalType":"string","name":"currency","type":"string"},{"internalType":"uint8","name":"decimals","type":"uint8"},{"internalType":"uint256","name":"totalSupply","type":"uint256"},{"internalType":"string","name":"entityName","type":"string"}],"stateMutability":"view","type":"function"},
        {"inputs":[{"internalType":"uint256","name":"entityId","type":"uint256"}],"name":"getEntityTokens","outputs":[{"internalType":"address[]","name":"tokenAddresses","type":"address[]"},{"internalType":"string[]","name":"currencies","type":"string[]"},{"internalType":"uint256[]","name":"supplies","type":"uint256[]"}],"stateMutability":"view","type":"function"},
        {"inputs":[],"name":"getEntityCount","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},
        {"inputs":[],"name":"getTokenCount","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},
        {"inputs":[{"internalType":"uint256","name":"offset","type":"uint256"},{"internalType":"uint256","name":"limit","type":"uint256"}],"name":"getEntities","outputs":[{"internalType":"uint256[]","name":"ids","type":"uint256[]"},{"internalType":"string[]","name":"names","type":"string[]"},{"internalType":"string[]","name":"jurisdictions","type":"string[]"},{"internalType":"bool[]","name":"activeStatuses","type":"bool[]"}],"stateMutability":"view","type":"function"},
        {"inputs":[{"internalType":"address","name":"account","type":"address"}],"name":"grantAuthorization","outputs":[],"stateMutability":"nonpayable","type":"function"},
        {"inputs":[{"internalType":"address","name":"account","type":"address"}],"name":"revokeAuthorization","outputs":[],"stateMutability":"nonpayable","type":"function"},
        {"inputs":[{"internalType":"address","name":"newAdmin","type":"address"}],"name":"transferAdmin","outputs":[],"stateMutability":"nonpayable","type":"function"}
    ];

    const TOKEN_ABI = [
        {"inputs":[{"internalType":"string","name":"name","type":"string"},{"internalType":"string","name":"symbol","type":"string"},{"internalType":"address","name":"initialOwner","type":"address"}],"stateMutability":"nonpayable","type":"constructor"},
        {"inputs":[{"internalType":"address","name":"to","type":"address"},{"internalType":"uint256","name":"amount","type":"uint256"}],"name":"mint","outputs":[],"stateMutability":"nonpayable","type":"function"},
        {"inputs":[{"internalType":"address","name":"to","type":"address"},{"internalType":"uint256","name":"value","type":"uint256"}],"name":"transfer","outputs":[{"internalType":"bool","name":"","type":"bool"}],"stateMutability":"nonpayable","type":"function"},
        {"inputs":[{"internalType":"address","name":"from","type":"address"},{"internalType":"address","name":"to","type":"address"},{"internalType":"uint256","name":"value","type":"uint256"}],"name":"transferFrom","outputs":[{"internalType":"bool","name":"","type":"bool"}],"stateMutability":"nonpayable","type":"function"},
        {"inputs":[{"internalType":"address","name":"spender","type":"address"},{"internalType":"uint256","name":"value","type":"uint256"}],"name":"approve","outputs":[{"internalType":"bool","name":"","type":"bool"}],"stateMutability":"nonpayable","type":"function"},
        {"inputs":[{"internalType":"address","name":"from","type":"address"},{"internalType":"uint256","name":"value","type":"uint256"}],"name":"burnFrom","outputs":[],"stateMutability":"nonpayable","type":"function"},
        {"inputs":[{"internalType":"uint256","name":"value","type":"uint256"}],"name":"burn","outputs":[],"stateMutability":"nonpayable","type":"function"},
        {"inputs":[{"internalType":"address","name":"account","type":"address"}],"name":"balanceOf","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},
        {"inputs":[],"name":"totalSupply","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},
        {"inputs":[],"name":"decimals","outputs":[{"internalType":"uint8","name":"","type":"uint8"}],"stateMutability":"view","type":"function"},
        {"inputs":[],"name":"owner","outputs":[{"internalType":"address","name":"","type":"address"}],"stateMutability":"view","type":"function"},
        {"inputs":[{"internalType":"address","name":"account","type":"address"}],"name":"isMinter","outputs":[{"internalType":"bool","name":"","type":"bool"}],"stateMutability":"view","type":"function"}
    ];

    // Utility functions
    function showStatus(message, type = 'info') {
        const statusEl = document.getElementById('statusMessage');
        statusEl.textContent = message;
        statusEl.className = `mb-6 p-4 rounded-lg border ${
            type === 'success' ? 'bg-green-500/20 border-green-400 text-green-100' :
            type === 'error' ? 'bg-red-500/20 border-red-400 text-red-100' :
            'bg-blue-500/20 border-blue-400 text-blue-100'
        }`;
        statusEl.classList.remove('hidden');
        setTimeout(() => statusEl.classList.add('hidden'), 5000);
    }

    function showTab(tabName) {
        console.log('Switching to tab:', tabName);
        const tabs = ['setup', 'entities', 'tokens', 'operations'];
        tabs.forEach(t => {
            const content = document.getElementById(`content-${t}`);
            const tab = document.getElementById(`tab-${t}`);
            if (content && tab) {
                if (t === tabName) {
                    content.classList.remove('hidden');
                    tab.className = 'px-6 py-3 rounded-lg font-semibold bg-white text-blue-900';
                } else {
                    content.classList.add('hidden');
                    tab.className = 'px-6 py-3 rounded-lg font-semibold bg-white/10 text-white';
                }
            }
        });
    }

    // Network functions
    async function connectToNetwork() {
        console.log('========================================');
        console.log('CONNECT TO NETWORK - START');
        console.log('========================================');
        console.log('Time:', new Date().toISOString());
        
        try {
            const rpcUrl = document.getElementById('rpcUrl').value;
            const privateKey = document.getElementById('privateKey').value;
            const factoryAddress = document.getElementById('factoryAddress').value;

            console.log('Step 1: Validating inputs...');
            console.log('  RPC URL:', rpcUrl);
            console.log('  Private Key length:', privateKey ? privateKey.length : 0);
            console.log('  Factory Address:', factoryAddress);

            if (!factoryAddress) {
                console.error('  ERROR: Factory address is empty');
                showStatus('Please enter factory contract address', 'error');
                return;
            }

            // Save settings to localStorage
            console.log('Step 2: Saving settings to localStorage...');
            localStorage.setItem('rpcUrl', rpcUrl);
            localStorage.setItem('privateKey', privateKey);
            localStorage.setItem('factoryAddress', factoryAddress);
            console.log('  Settings saved successfully');

            console.log('Step 3: Creating Web3 instance...');
            web3 = new Web3(rpcUrl);
            console.log('  Web3 instance created');
            console.log('  Web3 version:', web3.version);
            
            console.log('Step 4: Testing network connection...');
            try {
                const networkId = await web3.eth.net.getId();
                console.log('  Network ID:', networkId);
            } catch (netError) {
                console.error('  Network connection failed:', netError);
                showStatus('Cannot connect to network at ' + rpcUrl, 'error');
                return;
            }
            
            console.log('Step 5: Creating account from private key...');
            account = web3.eth.accounts.privateKeyToAccount(privateKey);
            web3.eth.accounts.wallet.add(account);
            console.log('  Account address:', account.address);

            console.log('Step 6: Creating factory contract instance...');
            console.log('  Factory address:', factoryAddress);
            console.log('  ABI length:', FACTORY_ABI.length, 'functions');
            
            // Check if there's code at this address
            console.log('  Checking if contract exists at address...');
            const code = await web3.eth.getCode(factoryAddress);
            console.log('  Contract code length:', code.length);
            console.log('  Contract code (first 100 chars):', code.substring(0, 100));
            
            if (code === '0x' || code === '0x0') {
                console.error('  ERROR: No contract code found at this address!');
                showStatus('No contract found at address: ' + factoryAddress + '. Please check the address.', 'error');
                return;
            }
            
            factory = new web3.eth.Contract(FACTORY_ABI, factoryAddress);
            console.log('  Factory contract instance created');

            console.log('Step 7: Getting current block number...');
            const blockNumber = await web3.eth.getBlockNumber();
            console.log('  Current block:', blockNumber);
            
            console.log('Step 8: Testing contract connection...');
            console.log('  Calling admin() function...');
            try {
                const admin = await factory.methods.admin().call();
                console.log('  Factory admin address:', admin);
                console.log('  Contract connection successful!');
            } catch (adminError) {
                console.error('  ERROR calling admin():', adminError);
                console.error('  Error message:', adminError.message);
                console.error('  Error stack:', adminError.stack);
                showStatus('Contract call failed. Check if the factory address is correct: ' + factoryAddress, 'error');
                return;
            }
            
            console.log('Step 9: Checking entity count...');
            try {
                const entityCount = await factory.methods.getEntityCount().call();
                console.log('  Entity count:', entityCount);
            } catch (countError) {
                console.error('  Error getting entity count:', countError.message);
            }
            
            console.log('Step 10: Checking token count...');
            try {
                const tokenCount = await factory.methods.getTokenCount().call();
                console.log('  Token count:', tokenCount);
            } catch (tokenCountError) {
                console.error('  Error getting token count:', tokenCountError.message);
            }
            
            console.log('Step 11: Updating UI...');
            document.getElementById('connectionStatus').innerHTML = `
                <span class="text-green-400 mr-2">●</span>
                <span class="text-white text-sm">${account.address.slice(0, 6)}...${account.address.slice(-4)}</span>
            `;
            document.getElementById('connectionStatus').className = 'flex items-center gap-2 bg-green-500/20 px-4 py-2 rounded-lg border border-green-400';
            console.log('  UI updated');

            showStatus(`Connected! Block: ${blockNumber}`, 'success');
            
            console.log('Step 12: Loading entities...');
            try {
                await loadEntities();
                console.log('  Entities loaded');
            } catch (e) {
                console.error('  Could not load entities:', e.message);
            }
            
            console.log('Step 13: Loading tokens...');
            try {
                await loadTokens();
                console.log('  Tokens loaded');
            } catch (e) {
                console.error('  Could not load tokens:', e.message);
            }
            
            console.log('========================================');
            console.log('CONNECT TO NETWORK - SUCCESS');
            console.log('========================================');
        } catch (error) {
            console.error('========================================');
            console.error('CONNECT TO NETWORK - FAILED');
            console.error('========================================');
            console.error('Error:', error);
            console.error('Error message:', error.message);
            console.error('Error stack:', error.stack);
            showStatus('Connection failed: ' + error.message, 'error');
        }
    }

    async function loadEntities() {
        if (!factory) return;

        try {
            console.log('Loading entities...');
            
            // First get the entity count
            let entityCount;
            try {
                entityCount = await factory.methods.getEntityCount().call();
                console.log('Entity count (raw):', entityCount);
                entityCount = Number(entityCount);
                console.log('Entity count (number):', entityCount);
            } catch (countError) {
                console.error('Error getting entity count:', countError);
                // Set display to show no entities
                const entitiesList = document.getElementById('entitiesList');
                const entitySelect = document.getElementById('deployEntityId');
                entitiesList.innerHTML = '<p class="text-gray-400">No entities registered yet</p>';
                entitySelect.innerHTML = '<option value="">Select Entity...</option>';
                return;
            }
            
            entities = [];
            const entitiesList = document.getElementById('entitiesList');
            const entitySelect = document.getElementById('deployEntityId');
            
            entitiesList.innerHTML = '';
            entitySelect.innerHTML = '<option value="">Select Entity...</option>';

            if (entityCount === 0) {
                entitiesList.innerHTML = '<p class="text-gray-400">No entities registered yet</p>';
                console.log('No entities found');
                return;
            }

            // Load entities with proper limit
            console.log(`Loading ${entityCount} entities...`);
            const entitiesData = await factory.methods.getEntities(0, entityCount).call();
            console.log('Entities data:', entitiesData);

            for (let i = 0; i < entitiesData.ids.length; i++) {
                const entity = {
                    id: entitiesData.ids[i].toString(),
                    name: entitiesData.names[i],
                    jurisdiction: entitiesData.jurisdictions[i],
                    active: entitiesData.activeStatuses[i]
                };
                entities.push(entity);

                entitiesList.innerHTML += `
                    <div class="bg-white/5 p-4 rounded-lg border border-white/10">
                        <div class="flex items-center justify-between mb-2">
                            <h3 class="text-white font-semibold">${entity.name}</h3>
                            <span class="px-2 py-1 text-xs rounded ${entity.active ? 'bg-green-500/20 text-green-300' : 'bg-red-500/20 text-red-300'}">
                                ${entity.active ? 'Active' : 'Inactive'}
                            </span>
                        </div>
                        <p class="text-sm text-gray-400">ID: ${entity.id}</p>
                        <p class="text-sm text-blue-300">${entity.jurisdiction}</p>
                    </div>
                `;

                if (entity.active) {
                    entitySelect.innerHTML += `<option value="${entity.id}">${entity.name}</option>`;
                }
            }

            if (entities.length === 0) {
                entitiesList.innerHTML = '<p class="text-gray-400">No entities registered yet</p>';
            }
            
            console.log('Finished loading entities. Total:', entities.length);
        } catch (error) {
            console.error('Error in loadEntities:', error);
            console.error('Error details:', {
                message: error.message,
                stack: error.stack
            });
            const entitiesList = document.getElementById('entitiesList');
            const entitySelect = document.getElementById('deployEntityId');
            entitiesList.innerHTML = '<p class="text-gray-400">No entities registered yet</p>';
            entitySelect.innerHTML = '<option value="">Select Entity...</option>';
        }
    }

    async function registerEntity() {
        if (!factory) {
            showStatus('Please connect to network first', 'error');
            return;
        }

        try {
            const name = document.getElementById('newEntityName').value;
            const jurisdiction = document.getElementById('newEntityJurisdiction').value;
            const regNum = document.getElementById('newEntityRegNum').value;
            const admin = document.getElementById('newEntityAdmin').value || account.address;

            if (!name || !jurisdiction) {
                showStatus('Please fill in required fields', 'error');
                return;
            }

            showStatus('Registering entity...', 'info');

            const tx = factory.methods.registerLegalEntity(name, jurisdiction, regNum, admin);
            const gas = await tx.estimateGas({ from: account.address });
            await tx.send({ from: account.address, gas, gasPrice: '0' });

            showStatus('Entity registered successfully!', 'success');
            
            document.getElementById('newEntityName').value = '';
            document.getElementById('newEntityJurisdiction').value = '';
            document.getElementById('newEntityRegNum').value = '';
            document.getElementById('newEntityAdmin').value = '';
            
            await loadEntities();
        } catch (error) {
            showStatus('Registration failed: ' + error.message, 'error');
            console.error(error);
        }
    }

    async function loadTokens() {
        if (!factory) return;

        try {
            console.log('Loading tokens...');
            let count;
            
            try {
                count = await factory.methods.getTokenCount().call();
                console.log('Token count (raw):', count);
                count = Number(count);
                console.log('Token count (number):', count);
            } catch (countError) {
                console.error('Error getting token count:', countError);
                // Set display to show no tokens
                const tokensList = document.getElementById('tokensList');
                const tokenSelect = document.getElementById('selectedToken');
                tokensList.innerHTML = '<p class="text-gray-400">No tokens deployed yet</p>';
                tokenSelect.innerHTML = '<option value="">Choose a token...</option>';
                return;
            }
            
            tokens = [];
            const tokensList = document.getElementById('tokensList');
            const tokenSelect = document.getElementById('selectedToken');
            
            tokensList.innerHTML = '';
            tokenSelect.innerHTML = '<option value="">Choose a token...</option>';

            if (count === 0) {
                tokensList.innerHTML = '<p class="text-gray-400">No tokens deployed yet</p>';
                console.log('No tokens found');
                return;
            }

            for (let i = 0; i < count; i++) {
                try {
                    console.log(`Loading token ${i}...`);
                    const tokenAddress = await factory.methods.allTokens(i).call();
                    console.log(`Token ${i} address:`, tokenAddress);
                    
                    const tokenInfo = await factory.methods.getTokenInfo(tokenAddress).call();
                    console.log(`Token ${i} info:`, tokenInfo);
                    
                    // Get actual decimals from the token contract
                    const tokenContract = new web3.eth.Contract(TOKEN_ABI, tokenAddress);
                    const actualDecimals = await tokenContract.methods.decimals().call();
                    console.log(`Token ${i} actual decimals:`, actualDecimals);
                    
                    const token = {
                        address: tokenAddress,
                        entityId: tokenInfo.entityId.toString(),
                        entityName: tokenInfo.entityName,
                        currency: tokenInfo.currency,
                        decimals: Number(actualDecimals),
                        totalSupply: tokenInfo.totalSupply.toString()
                    };
                    tokens.push(token);

                    const formattedSupply = (Number(token.totalSupply) / Math.pow(10, Number(token.decimals))).toFixed(2);

                    tokensList.innerHTML += `
                        <div class="bg-white/5 p-4 rounded-lg border border-white/10">
                            <div class="flex items-center justify-between mb-2">
                                <h3 class="text-white font-semibold">${token.entityName}</h3>
                                <span class="text-lg font-bold text-blue-300">${token.currency}</span>
                            </div>
                            <p class="text-xs text-gray-400 mb-2 font-mono">${token.address}</p>
                            <div class="flex items-center justify-between text-sm">
                                <span class="text-green-300">Supply: ${formattedSupply}</span>
                                <span class="text-gray-400">Decimals: ${token.decimals}</span>
                            </div>
                        </div>
                    `;

                    tokenSelect.innerHTML += `<option value="${i}">${token.entityName} - ${token.currency}</option>`;
                } catch (tokenError) {
                    console.error(`Error loading token ${i}:`, tokenError);
                }
            }

            if (tokens.length === 0) {
                tokensList.innerHTML = '<p class="text-gray-400">No tokens deployed yet</p>';
            }
            
            console.log('Finished loading tokens. Total:', tokens.length);
        } catch (error) {
            console.error('Error in loadTokens:', error);
            console.error('Error details:', {
                message: error.message,
                stack: error.stack
            });
            const tokensList = document.getElementById('tokensList');
            const tokenSelect = document.getElementById('selectedToken');
            tokensList.innerHTML = '<p class="text-gray-400">No tokens deployed yet</p>';
            tokenSelect.innerHTML = '<option value="">Choose a token...</option>';
        }
    }

    async function deployToken() {
        if (!factory) {
            showStatus('Please connect to network first', 'error');
            return;
        }

        try {
            const entityId = document.getElementById('deployEntityId').value;
            const currency = document.getElementById('deployCurrency').value;
            const decimals = document.getElementById('deployDecimals').value;

            if (!entityId) {
                showStatus('Please select an entity', 'error');
                return;
            }

            showStatus('Deploying token via factory...', 'info');

            const tx = factory.methods.deployToken(entityId, currency, decimals);
            const gas = await tx.estimateGas({ from: account.address });
            await tx.send({ from: account.address, gas, gasPrice: '0' });

            showStatus('Token deployed successfully!', 'success');
            await loadTokens();
        } catch (error) {
            showStatus('Deployment failed: ' + error.message, 'error');
            console.error(error);
        }
    }

    async function updateSelectedToken() {
        const index = document.getElementById('selectedToken').value;
        if (!index) {
            document.getElementById('tokenInfo').classList.add('hidden');
            return;
        }

        const token = tokens[index];
        const formattedSupply = (Number(token.totalSupply) / Math.pow(10, Number(token.decimals))).toFixed(Number(token.decimals));

        document.getElementById('tokenName').textContent = token.entityName;
        document.getElementById('tokenCurrency').textContent = token.currency;
        document.getElementById('tokenSupply').textContent = `Supply: ${formattedSupply}`;
        document.getElementById('tokenDecimals').textContent = `Decimals: ${token.decimals}`;
        document.getElementById('tokenAddress').textContent = token.address;
        document.getElementById('tokenInfo').classList.remove('hidden');
    }

    async function mintTokens() {
        const index = document.getElementById('selectedToken').value;
        if (!index) {
            showStatus('Please select a token', 'error');
            return;
        }

        const token = tokens[index];
        const toAddress = document.getElementById('mintAddress').value;
        const amount = document.getElementById('mintAmount').value;

        if (!toAddress) {
            showStatus('Please enter customer address', 'error');
            return;
        }

        try {
            const contract = new web3.eth.Contract(TOKEN_ABI, token.address);
            const amountWei = BigInt(Math.floor(parseFloat(amount) * Math.pow(10, Number(token.decimals))));

            showStatus('Minting tokens...', 'info');

            const tx = contract.methods.mint(toAddress, amountWei.toString());
            const gas = await tx.estimateGas({ from: account.address });
            await tx.send({ from: account.address, gas, gasPrice: '0' });

            showStatus(`Minted ${amount} ${token.currency}!`, 'success');
            await loadTokens();
        } catch (error) {
            showStatus('Mint failed: ' + error.message, 'error');
            console.error(error);
        }
    }

    async function transferTokens() {
        const index = document.getElementById('selectedToken').value;
        if (!index) {
            showStatus('Please select a token', 'error');
            return;
        }

        const token = tokens[index];
        const fromAddress = document.getElementById('transferFrom').value;
        const toAddress = document.getElementById('transferTo').value;
        const amount = document.getElementById('transferAmount').value;

        if (!toAddress) {
            showStatus('Please enter recipient address', 'error');
            return;
        }

        try {
            const contract = new web3.eth.Contract(TOKEN_ABI, token.address);
            const amountWei = BigInt(Math.floor(parseFloat(amount) * Math.pow(10, Number(token.decimals))));

            showStatus('Transferring tokens...', 'info');

            if (fromAddress && fromAddress.toLowerCase() !== account.address.toLowerCase()) {
                const approveTx = contract.methods.approve(account.address, amountWei.toString());
                await approveTx.send({ from: account.address, gas: 100000, gasPrice: '0' });
                
                const tx = contract.methods.transferFrom(fromAddress, toAddress, amountWei.toString());
                const gas = await tx.estimateGas({ from: account.address });
                await tx.send({ from: account.address, gas, gasPrice: '0' });
            } else {
                const tx = contract.methods.transfer(toAddress, amountWei.toString());
                const gas = await tx.estimateGas({ from: account.address });
                await tx.send({ from: account.address, gas, gasPrice: '0' });
            }

            showStatus(`Transferred ${amount} ${token.currency}!`, 'success');
            await loadTokens();
        } catch (error) {
            showStatus('Transfer failed: ' + error.message, 'error');
            console.error(error);
        }
    }

    async function burnTokens() {
        const index = document.getElementById('selectedToken').value;
        if (!index) {
            showStatus('Please select a token', 'error');
            return;
        }

        const token = tokens[index];
        const fromAddress = document.getElementById('burnAddress').value;
        const amount = document.getElementById('burnAmount').value;

        if (!fromAddress) {
            showStatus('Please enter customer address', 'error');
            return;
        }

        try {
            const contract = new web3.eth.Contract(TOKEN_ABI, token.address);
            const amountWei = BigInt(Math.floor(parseFloat(amount) * Math.pow(10, Number(token.decimals))));

            showStatus('Burning tokens...', 'info');

            const tx = contract.methods.burnFrom(fromAddress, amountWei.toString());
            const gas = await tx.estimateGas({ from: account.address });
            await tx.send({ from: account.address, gas, gasPrice: '0' });

            showStatus(`Burned ${amount} ${token.currency}!`, 'success');
            await loadTokens();
        } catch (error) {
            showStatus('Burn failed: ' + error.message, 'error');
            console.error(error);
        }
    }

    async function checkBalance() {
        const index = document.getElementById('selectedToken').value;
        if (!index) {
            showStatus('Please select a token', 'error');
            return;
        }

        const token = tokens[index];
        const address = document.getElementById('balanceAddress').value;

        if (!address) {
            showStatus('Please enter address', 'error');
            return;
        }

        try {
            const contract = new web3.eth.Contract(TOKEN_ABI, token.address);
            const balance = await contract.methods.balanceOf(address).call();
            
            const formattedBalance = (Number(balance) / Math.pow(10, Number(token.decimals))).toFixed(Number(token.decimals));

            const resultEl = document.getElementById('balanceResult');
            resultEl.querySelector('p').textContent = `Balance: ${formattedBalance} ${token.currency}`;
            resultEl.classList.remove('hidden');
            
            showStatus('Balance retrieved successfully', 'success');
        } catch (error) {
            showStatus('Balance check failed: ' + error.message, 'error');
            console.error(error);
        }
    }

    // Initialize event listeners
    console.log('Attaching event listeners...');
    
    const btnConnect = document.getElementById('btnConnect');
    if (btnConnect) {
        btnConnect.addEventListener('click', function() {
            console.log('Connect button clicked!');
            connectToNetwork();
        });
        console.log('Connect button listener attached');
    } else {
        console.error('btnConnect not found!');
    }

    document.getElementById('tab-setup').addEventListener('click', () => showTab('setup'));
    document.getElementById('tab-entities').addEventListener('click', () => showTab('entities'));
    document.getElementById('tab-tokens').addEventListener('click', () => showTab('tokens'));
    document.getElementById('tab-operations').addEventListener('click', () => showTab('operations'));

    document.getElementById('btnRefreshEntities').addEventListener('click', loadEntities);
    document.getElementById('btnRegisterEntity').addEventListener('click', registerEntity);
    document.getElementById('btnRefreshTokens').addEventListener('click', loadTokens);
    document.getElementById('btnDeployToken').addEventListener('click', deployToken);
    document.getElementById('selectedToken').addEventListener('change', updateSelectedToken);
    document.getElementById('btnMint').addEventListener('click', mintTokens);
    document.getElementById('btnTransfer').addEventListener('click', transferTokens);
    document.getElementById('btnBurn').addEventListener('click', burnTokens);
    document.getElementById('btnCheckBalance').addEventListener('click', checkBalance);

    console.log('All event listeners initialized successfully!');
}