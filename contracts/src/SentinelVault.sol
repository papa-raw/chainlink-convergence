// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IERC20 {
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
}

contract SentinelVault {
    struct Trade {
        address proposer;
        address counterparty;
        address tokenA;
        address tokenB;
        uint256 amountA;
        uint256 amountB;
        uint8 score;
        string riskLevel;
        bytes32 reasoningHash;
        uint256 timestamp;
        bool approved;
        bool executed;
        bool evaluated;
    }

    mapping(uint256 => Trade) public trades;
    uint256 public nextTradeId;
    uint8 public threshold;
    address public don;

    event TradeProposed(uint256 indexed tradeId, address indexed proposer, address indexed counterparty, address tokenA, address tokenB, uint256 amountA, uint256 amountB);
    event VerdictReceived(uint256 indexed tradeId, uint8 score, string riskLevel, bool approved);
    event TradeExecuted(uint256 indexed tradeId);
    event TradeBlocked(uint256 indexed tradeId, uint8 score, string riskLevel);

    error OnlyDON();
    error TradeNotEvaluated();
    error TradeNotApproved();
    error TradeAlreadyExecuted();
    error TradeAlreadyEvaluated();
    error TransferFailed();

    modifier onlyDON() {
        if (msg.sender != don) revert OnlyDON();
        _;
    }

    constructor(address _don, uint8 _threshold) {
        don = _don;
        threshold = _threshold;
    }

    /// @notice Agent A proposes a token trade with Agent B
    function proposeTrade(
        address tokenA,
        uint256 amountA,
        address tokenB,
        uint256 amountB,
        address counterparty
    ) external returns (uint256 tradeId) {
        tradeId = nextTradeId++;
        trades[tradeId] = Trade({
            proposer: msg.sender,
            counterparty: counterparty,
            tokenA: tokenA,
            tokenB: tokenB,
            amountA: amountA,
            amountB: amountB,
            score: 0,
            riskLevel: "",
            reasoningHash: bytes32(0),
            timestamp: block.timestamp,
            approved: false,
            executed: false,
            evaluated: false
        });
        emit TradeProposed(tradeId, msg.sender, counterparty, tokenA, tokenB, amountA, amountB);
    }

    /// @notice DON callback — writes the consensus verdict
    /// @dev Signature matches CRE's ABI encoding: (uint256, uint8, string, bytes32)
    function reportVerdict(
        uint256 tradeId,
        uint8 score,
        string calldata riskLevel,
        bytes32 reasoningHash
    ) external onlyDON {
        Trade storage trade = trades[tradeId];
        if (trade.evaluated) revert TradeAlreadyEvaluated();

        trade.score = score;
        trade.riskLevel = riskLevel;
        trade.reasoningHash = reasoningHash;
        trade.evaluated = true;

        if (score >= threshold) {
            trade.approved = true;
            emit VerdictReceived(tradeId, score, riskLevel, true);
        } else {
            emit TradeBlocked(tradeId, score, riskLevel);
            emit VerdictReceived(tradeId, score, riskLevel, false);
        }
    }

    /// @notice Execute an approved trade — atomic swap of both tokens
    /// @dev Both agents must have approved this contract for their respective tokens
    function executeTrade(uint256 tradeId) external {
        Trade storage trade = trades[tradeId];
        if (!trade.evaluated) revert TradeNotEvaluated();
        if (!trade.approved) revert TradeNotApproved();
        if (trade.executed) revert TradeAlreadyExecuted();

        trade.executed = true;

        // tokenA: proposer → counterparty
        bool s1 = IERC20(trade.tokenA).transferFrom(trade.proposer, trade.counterparty, trade.amountA);
        if (!s1) revert TransferFailed();

        // tokenB: counterparty → proposer
        bool s2 = IERC20(trade.tokenB).transferFrom(trade.counterparty, trade.proposer, trade.amountB);
        if (!s2) revert TransferFailed();

        emit TradeExecuted(tradeId);
    }

    /// @notice Get full trade details
    function getTrade(uint256 tradeId) external view returns (Trade memory) {
        return trades[tradeId];
    }

    /// @notice Check if a trade is approved
    function isApproved(uint256 tradeId) external view returns (bool) {
        return trades[tradeId].approved;
    }
}
