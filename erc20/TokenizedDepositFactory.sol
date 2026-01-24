// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "./TokenizedDepositToken.sol";

/**
 * @title TokenizedDepositFactory
 * @dev Factory contract for deploying and managing tokenized deposit tokens
 * Provides on-chain registry of all entities and tokens for complete discoverability
 */
contract TokenizedDepositFactory {
    
    // ============ STRUCTS ============
    
    struct LegalEntity {
        string legalName;
        string jurisdiction;
        string registrationNumber;
        address entityAdmin;
        bool isActive;
        uint256 createdAt;
    }
    
    struct TokenInfo {
        address tokenAddress;
        uint256 entityId;
        string currency;
        uint8 decimals;
        uint256 deployedAt;
        bool exists;
    }
    
    // ============ STATE VARIABLES ============
    
    // Entity storage
    mapping(uint256 => LegalEntity) public legalEntities;
    mapping(string => uint256) private entityNameToId;
    uint256 public nextEntityId = 1;
    
    // Token storage
    mapping(uint256 => mapping(string => TokenInfo)) public entityTokens; // entityId => currency => TokenInfo
    mapping(address => TokenInfo) public tokenRegistry; // tokenAddress => TokenInfo
    
    // Arrays for enumeration
    uint256[] public entityIds;
    address[] public allTokens;
    
    // Access control
    address public admin;
    mapping(address => bool) public authorized;
    
    // ============ EVENTS ============
    
    event LegalEntityRegistered(
        uint256 indexed entityId,
        string legalName,
        string jurisdiction,
        address entityAdmin
    );
    
    event TokenDeployed(
        uint256 indexed entityId,
        string currency,
        address tokenAddress,
        uint8 decimals
    );
    
    event EntityStatusChanged(uint256 indexed entityId, bool isActive);
    event AuthorizationChanged(address indexed account, bool authorized);
    
    // ============ MODIFIERS ============
    
    modifier onlyAdmin() {
        require(msg.sender == admin, "Factory: caller is not admin");
        _;
    }
    
    modifier onlyAuthorized() {
        require(authorized[msg.sender] || msg.sender == admin, "Factory: caller is not authorized");
        _;
    }
    
    // ============ CONSTRUCTOR ============
    
    constructor(address _admin) {
        admin = _admin;
        authorized[_admin] = true;
    }
    
    // ============ ENTITY MANAGEMENT ============
    
    /**
     * @dev Register a new legal entity
     */
    function registerLegalEntity(
        string memory legalName,
        string memory jurisdiction,
        string memory registrationNumber,
        address entityAdmin
    ) public onlyAuthorized returns (uint256) {
        require(bytes(legalName).length > 0, "Factory: legal name required");
        require(entityAdmin != address(0), "Factory: invalid admin address");
        require(entityNameToId[legalName] == 0, "Factory: entity already registered");
        
        uint256 entityId = nextEntityId++;
        
        legalEntities[entityId] = LegalEntity({
            legalName: legalName,
            jurisdiction: jurisdiction,
            registrationNumber: registrationNumber,
            entityAdmin: entityAdmin,
            isActive: true,
            createdAt: block.timestamp
        });
        
        entityNameToId[legalName] = entityId;
        entityIds.push(entityId);
        
        emit LegalEntityRegistered(entityId, legalName, jurisdiction, entityAdmin);
        
        return entityId;
    }
    
    /**
     * @dev Update entity status (activate/deactivate)
     */
    function setEntityStatus(uint256 entityId, bool isActive) public onlyAuthorized {
        require(legalEntities[entityId].createdAt > 0, "Factory: entity does not exist");
        legalEntities[entityId].isActive = isActive;
        emit EntityStatusChanged(entityId, isActive);
    }
    
    // ============ TOKEN DEPLOYMENT ============
    
    /**
     * @dev Deploy a new token for an entity-currency pair
     */
    function deployToken(
        uint256 entityId,
        string memory currency,
        uint8 decimals
    ) public onlyAuthorized returns (address) {
        LegalEntity memory entity = legalEntities[entityId];
        require(entity.createdAt > 0, "Factory: entity does not exist");
        require(entity.isActive, "Factory: entity is not active");
        require(bytes(currency).length > 0, "Factory: currency required");
        require(!entityTokens[entityId][currency].exists, "Factory: token already exists");
        
        // Deploy new token
        string memory tokenName = string(abi.encodePacked(entity.legalName, " ", currency));
        TokenizedDeposit token = new TokenizedDeposit(
            tokenName,
            currency,
            entity.entityAdmin
        );
        
        address tokenAddress = address(token);
        
        // Store token info
        TokenInfo memory tokenInfo = TokenInfo({
            tokenAddress: tokenAddress,
            entityId: entityId,
            currency: currency,
            decimals: decimals,
            deployedAt: block.timestamp,
            exists: true
        });
        
        entityTokens[entityId][currency] = tokenInfo;
        tokenRegistry[tokenAddress] = tokenInfo;
        allTokens.push(tokenAddress);
        
        emit TokenDeployed(entityId, currency, tokenAddress, decimals);
        
        return tokenAddress;
    }
    
    // ============ QUERY FUNCTIONS ============
    
    /**
     * @dev Get token address for entity-currency pair
     */
    function getTokenAddress(uint256 entityId, string memory currency) 
        public 
        view 
        returns (address) 
    {
        return entityTokens[entityId][currency].tokenAddress;
    }
    
    /**
     * @dev Get entity ID by name
     */
    function getEntityId(string memory legalName) public view returns (uint256) {
        return entityNameToId[legalName];
    }
    
    /**
     * @dev Get total liability (total supply) for entity-currency
     */
    function getEntityLiability(uint256 entityId, string memory currency) 
        public 
        view 
        returns (uint256) 
    {
        address tokenAddress = entityTokens[entityId][currency].tokenAddress;
        if (tokenAddress == address(0)) {
            return 0;
        }
        
        TokenizedDeposit token = TokenizedDeposit(tokenAddress);
        return token.totalSupply();
    }
    
    /**
     * @dev Get balance for an address in entity-currency token
     */
    function getBalance(uint256 entityId, string memory currency, address account) 
        public 
        view 
        returns (uint256) 
    {
        address tokenAddress = entityTokens[entityId][currency].tokenAddress;
        if (tokenAddress == address(0)) {
            return 0;
        }
        
        TokenizedDeposit token = TokenizedDeposit(tokenAddress);
        return token.balanceOf(account);
    }
    
    /**
     * @dev Get all balances for an address across all tokens
     */
    function getAllBalances(address account) 
        public 
        view 
        returns (
            address[] memory tokens,
            uint256[] memory balances,
            string[] memory currencies
        ) 
    {
        uint256 tokenCount = allTokens.length;
        tokens = new address[](tokenCount);
        balances = new uint256[](tokenCount);
        currencies = new string[](tokenCount);
        
        for (uint256 i = 0; i < tokenCount; i++) {
            address tokenAddress = allTokens[i];
            TokenizedDeposit token = TokenizedDeposit(tokenAddress);
            TokenInfo memory info = tokenRegistry[tokenAddress];
            
            tokens[i] = tokenAddress;
            balances[i] = token.balanceOf(account);
            currencies[i] = info.currency;
        }
        
        return (tokens, balances, currencies);
    }
    
    /**
     * @dev Get token info by address
     */
    function getTokenInfo(address tokenAddress) 
        public 
        view 
        returns (
            uint256 entityId,
            string memory currency,
            uint8 decimals,
            uint256 totalSupply,
            string memory entityName
        ) 
    {
        TokenInfo memory info = tokenRegistry[tokenAddress];
        require(info.exists, "Factory: token not found");
        
        LegalEntity memory entity = legalEntities[info.entityId];
        TokenizedDeposit token = TokenizedDeposit(tokenAddress);
        
        return (
            info.entityId,
            info.currency,
            info.decimals,
            token.totalSupply(),
            entity.legalName
        );
    }
    
    /**
     * @dev Get all tokens for an entity
     */
    function getEntityTokens(uint256 entityId) 
        public 
        view 
        returns (
            address[] memory tokenAddresses,
            string[] memory currencies,
            uint256[] memory supplies
        ) 
    {
        // Count tokens for this entity
        uint256 count = 0;
        for (uint256 i = 0; i < allTokens.length; i++) {
            if (tokenRegistry[allTokens[i]].entityId == entityId) {
                count++;
            }
        }
        
        // Populate arrays
        tokenAddresses = new address[](count);
        currencies = new string[](count);
        supplies = new uint256[](count);
        
        uint256 index = 0;
        for (uint256 i = 0; i < allTokens.length; i++) {
            address tokenAddr = allTokens[i];
            TokenInfo memory info = tokenRegistry[tokenAddr];
            
            if (info.entityId == entityId) {
                TokenizedDeposit token = TokenizedDeposit(tokenAddr);
                tokenAddresses[index] = tokenAddr;
                currencies[index] = info.currency;
                supplies[index] = token.totalSupply();
                index++;
            }
        }
        
        return (tokenAddresses, currencies, supplies);
    }
    
    /**
     * @dev Get total number of entities
     */
    function getEntityCount() public view returns (uint256) {
        return entityIds.length;
    }
    
    /**
     * @dev Get total number of tokens
     */
    function getTokenCount() public view returns (uint256) {
        return allTokens.length;
    }
    
    /**
     * @dev Get all entities (paginated)
     */
    function getEntities(uint256 offset, uint256 limit) 
        public 
        view 
        returns (
            uint256[] memory ids,
            string[] memory names,
            string[] memory jurisdictions,
            bool[] memory activeStatuses
        ) 
    {
        uint256 total = entityIds.length;
        uint256 end = offset + limit > total ? total : offset + limit;
        uint256 size = end > offset ? end - offset : 0;
        
        ids = new uint256[](size);
        names = new string[](size);
        jurisdictions = new string[](size);
        activeStatuses = new bool[](size);
        
        for (uint256 i = 0; i < size; i++) {
            uint256 entityId = entityIds[offset + i];
            LegalEntity memory entity = legalEntities[entityId];
            
            ids[i] = entityId;
            names[i] = entity.legalName;
            jurisdictions[i] = entity.jurisdiction;
            activeStatuses[i] = entity.isActive;
        }
        
        return (ids, names, jurisdictions, activeStatuses);
    }
    
    // ============ ADMIN FUNCTIONS ============
    
    /**
     * @dev Grant authorization to an address
     */
    function grantAuthorization(address account) public onlyAdmin {
        require(account != address(0), "Factory: invalid address");
        authorized[account] = true;
        emit AuthorizationChanged(account, true);
    }
    
    /**
     * @dev Revoke authorization from an address
     */
    function revokeAuthorization(address account) public onlyAdmin {
        authorized[account] = false;
        emit AuthorizationChanged(account, false);
    }
    
    /**
     * @dev Transfer admin role
     */
    function transferAdmin(address newAdmin) public onlyAdmin {
        require(newAdmin != address(0), "Factory: invalid address");
        admin = newAdmin;
        authorized[newAdmin] = true;
    }
}