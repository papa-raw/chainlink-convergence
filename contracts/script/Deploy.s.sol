// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "../src/SentinelVault.sol";
import "../src/AgentToken.sol";

contract DeployScript is Script {
    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address donAddress = vm.envAddress("DON_ADDRESS");
        uint8 threshold = uint8(vm.envUint("THRESHOLD"));

        vm.startBroadcast(deployerPrivateKey);

        // Deploy SentinelVault
        SentinelVault vault = new SentinelVault(donAddress, threshold);
        console.log("SentinelVault deployed at:", address(vault));
        console.log("DON address:", donAddress);
        console.log("Threshold:", threshold);

        // Deploy Tidus token (minted to deployer = Tidus/DON)
        AgentToken tidusToken = new AgentToken("Tidus Token", "TIDUS", 1_000_000 ether);
        console.log("TIDUS token deployed at:", address(tidusToken));

        // Approve vault for Tidus tokens
        tidusToken.approve(address(vault), type(uint256).max);
        console.log("Tidus approved vault for TIDUS");

        vm.stopBroadcast();
    }
}

contract DeployCoralToken is Script {
    function run() external {
        uint256 coralPrivateKey = vm.envUint("CORAL_PRIVATE_KEY");
        address vaultAddress = vm.envAddress("SENTINEL_VAULT_ADDRESS");

        vm.startBroadcast(coralPrivateKey);

        // Deploy Coral token (minted to Coral agent)
        AgentToken coralToken = new AgentToken("Coral Token", "CORAL", 1_000_000 ether);
        console.log("CORAL token deployed at:", address(coralToken));

        // Approve vault for Coral tokens
        coralToken.approve(vaultAddress, type(uint256).max);
        console.log("Coral approved vault for CORAL");

        vm.stopBroadcast();
    }
}
