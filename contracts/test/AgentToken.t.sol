// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Test.sol";
import "../src/AgentToken.sol";

contract AgentTokenTest is Test {
    AgentToken token;
    address deployer = address(this);
    address alice = address(0xA1);
    address bob = address(0xB0);

    uint256 constant SUPPLY = 1_000_000 ether;

    function setUp() public {
        token = new AgentToken("Tidus Token", "TIDUS", SUPPLY);
    }

    function test_metadata() public view {
        assertEq(token.name(), "Tidus Token");
        assertEq(token.symbol(), "TIDUS");
        assertEq(token.decimals(), 18);
        assertEq(token.totalSupply(), SUPPLY);
    }

    function test_deployerBalance() public view {
        assertEq(token.balanceOf(deployer), SUPPLY);
    }

    function test_transfer() public {
        token.transfer(alice, 100 ether);
        assertEq(token.balanceOf(alice), 100 ether);
        assertEq(token.balanceOf(deployer), SUPPLY - 100 ether);
    }

    function test_transfer_insufficientBalance() public {
        vm.prank(alice);
        vm.expectRevert("Insufficient balance");
        token.transfer(bob, 1 ether);
    }

    function test_approve() public {
        token.approve(alice, 50 ether);
        assertEq(token.allowance(deployer, alice), 50 ether);
    }

    function test_transferFrom() public {
        token.approve(alice, 100 ether);

        vm.prank(alice);
        token.transferFrom(deployer, bob, 60 ether);

        assertEq(token.balanceOf(bob), 60 ether);
        assertEq(token.balanceOf(deployer), SUPPLY - 60 ether);
        assertEq(token.allowance(deployer, alice), 40 ether);
    }

    function test_transferFrom_insufficientAllowance() public {
        token.approve(alice, 10 ether);

        vm.prank(alice);
        vm.expectRevert("Insufficient allowance");
        token.transferFrom(deployer, bob, 50 ether);
    }
}
