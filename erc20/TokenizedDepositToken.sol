// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title TokenizedDeposit
 * @dev ERC20 token contract with mint, burn, and transfer capabilities
 * Uses OpenZeppelin's secure implementations for ERC20, burnable tokens, and access control
 * Designed for tokenized deposits with owner-controlled minting
 */
contract TokenizedDeposit is ERC20, ERC20Burnable, Ownable {
    // Custom events
    event Mint(address indexed to, uint256 amount);
    event MinterAdded(address indexed account);
    event MinterRemoved(address indexed account);
    
    // Access control for minters
    mapping(address => bool) public minters;
    
    /**
     * @dev Constructor sets the token details and initial owner
     * @param name Token name
     * @param symbol Token symbol
     * @param initialOwner The initial owner of the contract (who can add/remove minters)
     */
    constructor(
        string memory name,
        string memory symbol,
        address initialOwner
    ) ERC20(name, symbol) {
        // Transfer ownership to initialOwner if different from deployer
        if (initialOwner != msg.sender) {
            transferOwnership(initialOwner);
        }
        
        // Initial owner is automatically a minter
        minters[initialOwner] = true;
        emit MinterAdded(initialOwner);
    }
    
    /**
     * @dev Mint new tokens to a specified address (only minters)
     * @param to The address to mint tokens to
     * @param amount The amount to mint
     */
    function mint(address to, uint256 amount) public onlyMinter {
        _mint(to, amount);
        emit Mint(to, amount);
    }
    
    /**
     * @dev Add a new minter address (only owner)
     * @param account The address to add as minter
     */
    function addMinter(address account) public onlyOwner {
        require(account != address(0), "TokenizedDeposit: cannot add zero address as minter");
        require(!minters[account], "TokenizedDeposit: account is already a minter");
        
        minters[account] = true;
        emit MinterAdded(account);
    }
    
    /**
     * @dev Remove a minter address (only owner)
     * @param account The address to remove as minter
     */
    function removeMinter(address account) public onlyOwner {
        require(minters[account], "TokenizedDeposit: account is not a minter");
        
        minters[account] = false;
        emit MinterRemoved(account);
    }
    
    /**
     * @dev Check if an address is a minter
     * @param account The address to check
     * @return true if the address is a minter
     */
    function isMinter(address account) public view returns (bool) {
        return minters[account] || account == owner();
    }
    
    /**
     * @dev Modifier to restrict function access to minters only
     */
    modifier onlyMinter() {
        require(isMinter(msg.sender), "TokenizedDeposit: caller is not a minter");
        _;
    }
    
    /**
     * @dev Override burn to emit custom event
     * @param value The amount to burn
     */
    function burn(uint256 value) public override {
        super.burn(value);
    }
    
    /**
     * @dev Override burnFrom to emit custom event
     * @param from The address to burn tokens from
     * @param value The amount to burn
     */
    function burnFrom(address from, uint256 value) public override {
        super.burnFrom(from, value);
    }
}