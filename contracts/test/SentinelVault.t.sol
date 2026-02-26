// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Test.sol";
import "../src/SentinelVault.sol";
import "../src/AgentToken.sol";

contract SentinelVaultTest is Test {
    SentinelVault vault;
    AgentToken tidusToken;
    AgentToken coralToken;

    address don = address(0xD00);
    address tidus = address(0xA1);
    address coral = address(0xA2);
    uint8 threshold = 50;

    uint256 constant SUPPLY = 1_000_000 ether;

    function setUp() public {
        vault = new SentinelVault(don, threshold);

        // Deploy tokens — each agent gets their supply
        vm.prank(tidus);
        tidusToken = new AgentToken("Tidus Token", "TIDUS", SUPPLY);

        vm.prank(coral);
        coralToken = new AgentToken("Coral Token", "CORAL", SUPPLY);

        // Both agents approve the vault
        vm.prank(tidus);
        tidusToken.approve(address(vault), type(uint256).max);

        vm.prank(coral);
        coralToken.approve(address(vault), type(uint256).max);
    }

    function test_proposeTrade() public {
        vm.prank(tidus);
        uint256 tradeId = vault.proposeTrade(
            address(tidusToken), 100 ether,
            address(coralToken), 50 ether,
            coral
        );

        assertEq(tradeId, 0);
        assertEq(vault.nextTradeId(), 1);

        SentinelVault.Trade memory trade = vault.getTrade(0);
        assertEq(trade.proposer, tidus);
        assertEq(trade.counterparty, coral);
        assertEq(trade.tokenA, address(tidusToken));
        assertEq(trade.tokenB, address(coralToken));
        assertEq(trade.amountA, 100 ether);
        assertEq(trade.amountB, 50 ether);
        assertFalse(trade.evaluated);
        assertFalse(trade.approved);
        assertFalse(trade.executed);
    }

    function test_reportVerdict_approved() public {
        vm.prank(tidus);
        vault.proposeTrade(
            address(tidusToken), 100 ether,
            address(coralToken), 50 ether,
            coral
        );

        vm.prank(don);
        vault.reportVerdict(0, 91, "LOW", keccak256("safe trade"));

        SentinelVault.Trade memory trade = vault.getTrade(0);
        assertEq(trade.score, 91);
        assertEq(trade.riskLevel, "LOW");
        assertTrue(trade.evaluated);
        assertTrue(trade.approved);
        assertTrue(vault.isApproved(0));
    }

    function test_reportVerdict_blocked() public {
        vm.prank(tidus);
        vault.proposeTrade(
            address(tidusToken), 100 ether,
            address(coralToken), 50 ether,
            coral
        );

        vm.prank(don);
        vault.reportVerdict(0, 8, "CRITICAL", keccak256("scam"));

        SentinelVault.Trade memory trade = vault.getTrade(0);
        assertEq(trade.score, 8);
        assertTrue(trade.evaluated);
        assertFalse(trade.approved);
        assertFalse(vault.isApproved(0));
    }

    function test_executeTrade_approved() public {
        vm.prank(tidus);
        vault.proposeTrade(
            address(tidusToken), 100 ether,
            address(coralToken), 50 ether,
            coral
        );

        vm.prank(don);
        vault.reportVerdict(0, 91, "LOW", keccak256("safe"));

        vault.executeTrade(0);

        SentinelVault.Trade memory trade = vault.getTrade(0);
        assertTrue(trade.executed);

        // Verify token balances after swap
        assertEq(tidusToken.balanceOf(tidus), SUPPLY - 100 ether);
        assertEq(tidusToken.balanceOf(coral), 100 ether);
        assertEq(coralToken.balanceOf(coral), SUPPLY - 50 ether);
        assertEq(coralToken.balanceOf(tidus), 50 ether);
    }

    function test_executeTrade_blocked() public {
        vm.prank(tidus);
        vault.proposeTrade(
            address(tidusToken), 100 ether,
            address(coralToken), 50 ether,
            coral
        );

        vm.prank(don);
        vault.reportVerdict(0, 8, "CRITICAL", keccak256("scam"));

        vm.expectRevert(SentinelVault.TradeNotApproved.selector);
        vault.executeTrade(0);
    }

    function test_executeTrade_notEvaluated() public {
        vm.prank(tidus);
        vault.proposeTrade(
            address(tidusToken), 100 ether,
            address(coralToken), 50 ether,
            coral
        );

        vm.expectRevert(SentinelVault.TradeNotEvaluated.selector);
        vault.executeTrade(0);
    }

    function test_reportVerdict_onlyDON() public {
        vm.prank(tidus);
        vault.proposeTrade(
            address(tidusToken), 100 ether,
            address(coralToken), 50 ether,
            coral
        );

        vm.prank(tidus); // not the DON
        vm.expectRevert(SentinelVault.OnlyDON.selector);
        vault.reportVerdict(0, 91, "LOW", keccak256("safe"));
    }

    function test_executeTrade_doubleExecution() public {
        vm.prank(tidus);
        vault.proposeTrade(
            address(tidusToken), 100 ether,
            address(coralToken), 50 ether,
            coral
        );

        vm.prank(don);
        vault.reportVerdict(0, 91, "LOW", keccak256("safe"));

        vault.executeTrade(0);

        vm.expectRevert(SentinelVault.TradeAlreadyExecuted.selector);
        vault.executeTrade(0);
    }

    function test_reportVerdict_doubleEvaluation() public {
        vm.prank(tidus);
        vault.proposeTrade(
            address(tidusToken), 100 ether,
            address(coralToken), 50 ether,
            coral
        );

        vm.prank(don);
        vault.reportVerdict(0, 91, "LOW", keccak256("safe"));

        vm.prank(don);
        vm.expectRevert(SentinelVault.TradeAlreadyEvaluated.selector);
        vault.reportVerdict(0, 50, "MEDIUM", keccak256("reevaluate"));
    }
}
