package com.lvsiqi.gameserver.websocket.handler;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.google.common.collect.ImmutableMap;
import com.lvsiqi.gameserver.websocket.entity.*;
import com.lvsiqi.gameserver.websocket.manager.PlayerManager;
import com.lvsiqi.gameserver.websocket.manager.RoomManager;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.*;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.io.IOException;
import java.util.*;
import java.util.concurrent.*;

/**
 * Tetris游戏WebSocket处理器
 */
@Component
public class TetrisGameHandler extends TextWebSocketHandler {

    private static final Logger logger = LoggerFactory.getLogger(TetrisGameHandler.class);

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final PlayerManager playerManager;
    private final RoomManager roomManager;
    private final ScheduledExecutorService scheduler = Executors.newScheduledThreadPool(5);
    private final Random random = new Random();

    private static final String[] ADJECTIVES = {"快乐的", "疯狂的", "冷静的", "闪耀的", "神秘的", "勇敢的", "机智的", "无敌的"};
    private static final String[] NOUNS = {"方块", "达人", "高手", "玩家", "勇士", "先锋", "大师", "传奇"};

    public TetrisGameHandler(PlayerManager playerManager, RoomManager roomManager) {
        this.playerManager = playerManager;
        this.roomManager = roomManager;
    }

    private String generateRandomName() {
        return ADJECTIVES[random.nextInt(ADJECTIVES.length)] + NOUNS[random.nextInt(NOUNS.length)] + (random.nextInt(900) + 100);
    }

    /**
     * 连接建立
     */
    @Override
    public void afterConnectionEstablished(WebSocketSession session) throws Exception {
        logger.info("WebSocket连接建立: {}", session.getId());

        String randomName = generateRandomName();
        Player player = playerManager.addPlayer(randomName, session);

        // 发送连接成功消息和分配的名字
        sendMessage(session, "connected", ImmutableMap.of(
                "playerId", player.getPlayerId(),
                "playerName", player.getPlayerName(),
                "serverTime", System.currentTimeMillis()
        ));
    }

    /**
     * 处理文本消息
     */
    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) throws Exception {
        String payload = message.getPayload();
        //logger.info("收到消息: {}", payload);

        try {
            JsonNode json = objectMapper.readTree(payload);
            String type = json.get("type").asText();
            JsonNode data = json.get("data");

            switch (type) {
                case "ping":
                    handlePing(session);
                    break;
                case "create_room":
                    handleCreateRoom(session, data);
                    break;
                case "join_room":
                    handleJoinRoom(session, data);
                    break;
                case "leave_room":
                    handleLeaveRoom(session, data);
                    break;
                case "player_ready":
                    handlePlayerReady(session, data);
                    break;
                case "get_room_list":
                    handleGetRoomList(session);
                    break;
                case "game_start":
                    handleGameStart(session, data);
                    break;
                case "game_end":
                    handleGameEnd(session, data);
                    break;
                case "game_pause":
                    handleGamePause(session, data);
                    break;
                case "surrender":
                    handleSurrender(session, data);
                    break;
                case "player_state":
                    handlePlayerState(session, data);
                    break;
                case "attack":
                    handleAttack(session, data);
                    break;
                case "board_snapshot":
                    handleBoardSnapshot(session, data);
                    break;
                default:
                    logger.warn("未知消息类型: {}", type);
                    sendError(session, "INVALID_MESSAGE", "未知消息类型: " + type);
            }
        } catch (Exception e) {
            logger.error("处理消息失败", e);
            sendError(session, "SERVER_ERROR", "服务器内部错误: " + e.getMessage());
        }
    }

    /**
     * 处理心跳
     */
    private void handlePing(WebSocketSession session) throws IOException {
        Player player = playerManager.getPlayerBySession(session);
        if (player != null) {
            player.updateHeartbeat();
        }
        sendMessage(session, "pong", ImmutableMap.of("serverTime", System.currentTimeMillis()));
    }

    /**
     * 创建房间
     */
    private void handleCreateRoom(WebSocketSession session, JsonNode data) throws IOException {
        String roomName = data.get("roomName").asText();
        // 获取分差阈值（可选参数，默认为0表示禁用）
        Integer maxScoreGap = data.has("maxScoreGap") ? data.get("maxScoreGap").asInt() : 0;
        // 获取游戏难度预设（可选参数，默认为standard）
        String preset = data.has("preset") ? data.get("preset").asText() : "standard";

        Player player = playerManager.getPlayerBySession(session);
        if (player == null) return;

        // 创建房间（带分差阈值和难度预设）
        Room room = roomManager.createRoom(roomName, player.getPlayerId(), player.getPlayerName(), maxScoreGap, preset);

        // 添加玩家到房间
        room.addPlayer(player);
        player.setReady(true); // 房主默认准备

        logger.info("玩家 {} 创建房间: {}, 分差阈值: {}, 难度: {}", player.getPlayerName(), roomName, maxScoreGap, preset);

        // 响应（包含分差阈值和难度预设）
        Map<String, Object> responseData = new HashMap<>();
        responseData.put("roomId", room.getRoomId());
        responseData.put("roomName", room.getRoomName());
        responseData.put("playerId", player.getPlayerId());
        responseData.put("playerName", player.getPlayerName());
        responseData.put("createdAt", room.getCreatedAt());
        responseData.put("maxScoreGap", room.getMaxScoreGap());
        responseData.put("preset", room.getPreset());

        sendMessage(session, "room_created", responseData);

        broadcastRoomListUpdate();
    }

    /**
     * 加入房间
     */
    private void handleJoinRoom(WebSocketSession session, JsonNode data) throws IOException {
        String roomId = data.get("roomId").asText();

        Room room = roomManager.getRoom(roomId);
        if (room == null) {
            sendError(session, "ROOM_NOT_FOUND", "房间不存在");
            return;
        }

        if (room.isFull()) {
            sendError(session, "ROOM_FULL", "房间已满");
            return;
        }

        Player player = playerManager.getPlayerBySession(session);
        if (player == null) return;

        // 添加玩家到房间
        room.addPlayer(player);
        player.setReady(false); // 加入者默认未准备

        // 获取对手
        Player opponent = room.getOpponent(player.getPlayerId());

        logger.info("玩家 {} 加入房间: {}", player.getPlayerName(), roomId);

        // 响应给加入者（包含分差阈值）
        Map<String, Object> responseData = new HashMap<>();
        responseData.put("roomId", room.getRoomId());
        responseData.put("roomName", room.getRoomName());
        responseData.put("playerId", player.getPlayerId());
        responseData.put("playerName", player.getPlayerName());
        responseData.put("opponentId", opponent != null ? opponent.getPlayerId() : "");
        responseData.put("opponentName", opponent != null ? opponent.getPlayerName() : "");
        responseData.put("opponentReady", opponent != null && opponent.isReady());
        responseData.put("maxScoreGap", room.getMaxScoreGap());  // 返回房间的分差阈值
        responseData.put("preset", room.getPreset());  // 返回房间的难度预设

        sendMessage(session, "room_joined", responseData);

        // 广播给房间内其他玩家
        broadcastToRoom(room, "player_joined", ImmutableMap.of(
                "playerId", player.getPlayerId(),
                "playerName", player.getPlayerName(),
                "roomId", room.getRoomId()
        ), player.getPlayerId());

        broadcastRoomListUpdate();
    }

    /**
     * 离开房间
     */
    private void handleLeaveRoom(WebSocketSession session, JsonNode data) throws IOException {
        String roomId = data.get("roomId").asText();
        String playerId = data.get("playerId").asText();

        Room room = roomManager.getRoom(roomId);
        if (room == null) return;

        Player player = room.getPlayer(playerId);
        if (player == null) return;

        // 如果游戏正在进行，离开者判负
        if (room.getStatus() == RoomStatus.PLAYING) {
            Player opponent = room.getOpponent(playerId);
            if (opponent != null) {
                broadcastToRoom(room, "game_end", ImmutableMap.of(
                        "roomId", roomId,
                        "winnerId", opponent.getPlayerId(),
                        "winnerName", opponent.getPlayerName(),
                        "loserId", playerId,
                        "loserName", player.getPlayerName(),
                        "reason", "disconnect"
                ), null);
            }
            room.setStatus(RoomStatus.WAITING);
        }

        logger.info("玩家 {} 离开房间: {}", player.getPlayerName(), roomId);

        // 移除玩家
        room.removePlayer(playerId);

        // 广播
        broadcastToRoom(room, "player_left", ImmutableMap.of(
                "playerId", playerId,
                "playerName", player.getPlayerName(),
                "reason", "left"
        ), null);

        // 房主离开处理
        if (playerId.equals(room.getOwnerId())) {
            if (room.isEmpty()) {
                // 房间空了，删除房间
                logger.info("房间 {} 因房主离开且无其他玩家而删除", room.getRoomName());
                roomManager.removeRoom(roomId);
            } else {
                // 房间还有其他玩家，转移房主
                Player newOwner = room.getPlayers().stream().findFirst().orElse(null);
                if (newOwner != null) {
                    room.setOwnerId(newOwner.getPlayerId());
                    room.setOwnerName(newOwner.getPlayerName());
                    newOwner.setReady(true); // 新房主默认准备
                    logger.info("房间 {} 房主转移给 {}", room.getRoomName(), newOwner.getPlayerName());

                    // 1. 通知房间内所有人房主变更
                    broadcastToRoom(room, "owner_changed", ImmutableMap.of(
                            "roomId", room.getRoomId(),
                            "newOwnerId", newOwner.getPlayerId(),
                            "newOwnerName", newOwner.getPlayerName()
                    ), null);

                    // 2. 广播新房主的准备状态
                    broadcastToRoom(room, "player_ready", ImmutableMap.of(
                            "playerId", newOwner.getPlayerId(),
                            "playerName", newOwner.getPlayerName(),
                            "isReady", true
                    ), null);
                }
            }
        } else if (room.isEmpty()) {
            // 非房主离开但房间空了，删除房间
            logger.info("房间 {} 因变空而删除", room.getRoomName());
            roomManager.removeRoom(roomId);
        }

        broadcastRoomListUpdate();
    }

    /**
     * 获取房间列表
     */
    private void handleGetRoomList(WebSocketSession session) throws IOException {
        List<Room> rooms = roomManager.getWaitingRooms();
        List<Map<String, Object>> roomList = new ArrayList<>();

        for (Room room : rooms) {
            Map<String, Object> roomData = new HashMap<>();
            roomData.put("roomId", room.getRoomId());
            roomData.put("roomName", room.getRoomName());
            roomData.put("playerCount", room.getPlayerCount());
            roomData.put("maxPlayers", room.getMaxPlayers());
            roomData.put("status", room.getStatus().name().toLowerCase());
            roomData.put("createdAt", room.getCreatedAt());
            roomData.put("maxScoreGap", room.getMaxScoreGap());  // 新增：分差阈值
            roomData.put("preset", room.getPreset());  // 新增：难度预设
            roomList.add(roomData);
        }

        sendMessage(session, "room_list", ImmutableMap.of("rooms", roomList));
    }

    /**
     * 处理玩家准备
     */
    private void handlePlayerReady(WebSocketSession session, JsonNode data) throws IOException {
        String roomId = data.get("roomId").asText();
        String playerId = data.get("playerId").asText();
        boolean isReady = data.get("isReady").asBoolean();

        Room room = roomManager.getRoom(roomId);
        if (room == null) return;

        Player player = room.getPlayer(playerId);
        if (player == null) return;

        player.setReady(isReady);

        logger.info("玩家 {} 准备状态: {}", player.getPlayerName(), isReady);

        // 广播准备状态
        broadcastToRoom(room, "player_ready", ImmutableMap.of(
                "playerId", playerId,
                "playerName", player.getPlayerName(),
                "isReady", isReady
        ), null);
    }

    /**
     * 游戏开始
     */
    private void handleGameStart(WebSocketSession session, JsonNode data) throws IOException {
        String roomId = data.get("roomId").asText();
        String playerId = data.get("playerId").asText();

        Room room = roomManager.getRoom(roomId);
        if (room == null) {
            sendError(session, "ROOM_NOT_FOUND", "房间不存在");
            return;
        }

        if (!playerId.equals(room.getOwnerId())) {
            sendError(session, "NOT_ROOM_OWNER", "只有房主可以开始游戏");
            return;
        }

        // 检查是否所有玩家都已准备
        if (room.getPlayerCount() < 2) {
            sendError(session, "NOT_ENOUGH_PLAYERS", "人数不足，无法开始游戏");
            return;
        }

        for (Player p : room.getPlayers()) {
            if (!p.isReady() && !p.getPlayerId().equals(room.getOwnerId())) {
                sendError(session, "PLAYERS_NOT_READY", "还有玩家未准备");
                return;
            }
        }

        room.setStatus(RoomStatus.PLAYING);
        room.setStartedAt(System.currentTimeMillis());

        // 生成共享随机种子（确保双方方块序列一致）
        // 使用当前时间戳与随机数异或，生成更分散的种子
        long seed = System.currentTimeMillis() ^ random.nextLong();

        logger.info("房间 {} 游戏开始, 随机种子: {}", roomId, seed);

        // 广播游戏开始（3秒倒计时 + 共享种子）
        broadcastToRoom(room, "game_start", ImmutableMap.of(
                "roomId", roomId,
                "countdown", 3,
                "startTime", System.currentTimeMillis() + 3000,
                "seed", seed  // 新增：共享随机种子
        ), null);
    }

    /**
     * 游戏结束
     */
    private void handleGameEnd(WebSocketSession session, JsonNode data) throws IOException {
        String roomId = data.get("roomId").asText();
        String playerId = data.get("playerId").asText();
        Integer score = data.get("score").asInt();
        Integer lines = data.get("lines").asInt();

        Room room = roomManager.getRoom(roomId);
        if (room == null) {
            return;
        }

        Player player = room.getPlayer(playerId);
        Player opponent = room.getOpponent(playerId);

        if (player == null) {
            return;
        }

        logger.info("玩家 {} 游戏结束, 分数: {}", player.getPlayerName(), score);

        // 判断胜负
        String winnerId = opponent != null ? opponent.getPlayerId() : playerId;
        String winnerName = opponent != null ? opponent.getPlayerName() : player.getPlayerName();

        // 广播游戏结束
        List<Map<String, Object>> results = new ArrayList<>();
        results.add(ImmutableMap.of(
                "playerId", winnerId,
                "playerName", winnerName,
                "score", opponent != null ? opponent.getState().getScore() : score,
                "lines", opponent != null ? opponent.getState().getLines() : lines,
                "rank", 1
        ));
        results.add(ImmutableMap.of(
                "playerId", playerId,
                "playerName", player.getPlayerName(),
                "score", score,
                "lines", lines,
                "rank", 2
        ));

        broadcastToRoom(room, "game_end", ImmutableMap.of(
                "roomId", roomId,
                "winnerId", winnerId,
                "winnerName", winnerName,
                "loserId", playerId,
                "loserName", player.getPlayerName(),
                "results", results
        ), null);

        // 游戏结束，房间状态设为等待，允许重新开始或准备
        room.setStatus(RoomStatus.WAITING);

        // 重置准备状态，房主默认准备，其他人需要重新准备
        for (Player p : room.getPlayers()) {
            p.setReady(p.getPlayerId().equals(room.getOwnerId()));
        }

        // 30秒后如果房间还是空的或没开始，则删除房间（可选，根据业务逻辑调整）
        // scheduler.schedule(() -> {
        //    Room r = roomManager.getRoom(roomId);
        //    if (r != null && r.isEmpty()) roomManager.removeRoom(roomId);
        // }, 30, TimeUnit.SECONDS);
    }

    /**
     * 处理游戏暂停/恢复
     */
    private void handleGamePause(WebSocketSession session, JsonNode data) throws IOException {
        String roomId = data.get("roomId").asText();
        String playerId = data.get("playerId").asText();
        boolean isPaused = data.get("isPaused").asBoolean();

        Room room = roomManager.getRoom(roomId);
        if (room == null) {
            return;
        }

        logger.info("房间 {} 玩家 {} 请求暂停/恢复: {}", roomId, playerId, isPaused);

        // 转发给对手
        broadcastToRoom(room, "game_pause", ImmutableMap.of(
                "playerId", playerId,
                "isPaused", isPaused
        ), playerId);
    }

    /**
     * 处理认输
     */
    private void handleSurrender(WebSocketSession session, JsonNode data) throws IOException {
        String roomId = data.get("roomId").asText();
        String playerId = data.get("playerId").asText();

        Room room = roomManager.getRoom(roomId);
        if (room == null || room.getStatus() != RoomStatus.PLAYING) return;

        Player loser = room.getPlayer(playerId);
        Player winner = room.getOpponent(playerId);

        if (loser == null || winner == null) return;

        logger.info("玩家 {} 认输", loser.getPlayerName());

        broadcastToRoom(room, "game_end", ImmutableMap.of(
                "roomId", roomId,
                "winnerId", winner.getPlayerId(),
                "winnerName", winner.getPlayerName(),
                "loserId", loser.getPlayerId(),
                "loserName", loser.getPlayerName(),
                "reason", "surrender"
        ), null);

        room.setStatus(RoomStatus.WAITING);
        // 重置准备状态，房主默认准备
        for (Player p : room.getPlayers()) {
            p.setReady(p.getPlayerId().equals(room.getOwnerId()));
        }
    }

    /**
     * 玩家状态更新
     */
    private void handlePlayerState(WebSocketSession session, JsonNode data) throws IOException {
        String playerId = data.get("playerId").asText();
        String roomId = data.get("roomId").asText();
        JsonNode state = data.get("state");

        Room room = roomManager.getRoom(roomId);
        if (room == null) {
            return;
        }

        Player player = room.getPlayer(playerId);
        if (player == null) {
            return;
        }

        // 更新玩家状态
        PlayerState playerState = player.getState();
        playerState.setScore(state.get("score").asInt());
        playerState.setLines(state.get("lines").asInt());
        playerState.setLevel(state.get("level").asInt());
        playerState.setCombo(state.get("combo").asInt());
        playerState.setB2bLevel(state.get("b2bLevel").asInt());
        playerState.setPendingGarbage(state.get("pendingGarbage").asInt());

        // 新增：如果客户端传了坦克槽高度，也可以记录（可选）
        // if (state.has("tankAmount")) { ... }

        // 转发给对手
        broadcastToRoom(room, "player_state", ImmutableMap.of(
                "playerId", playerId,
                "playerName", player.getPlayerName(),
                "state", ImmutableMap.of(
                        "score", playerState.getScore(),
                        "lines", playerState.getLines(),
                        "level", playerState.getLevel(),
                        "combo", playerState.getCombo(),
                        "b2bLevel", playerState.getB2bLevel(),
                        "pendingGarbage", playerState.getPendingGarbage(),
                        "b2bCharge", state.has("b2bCharge") ? state.get("b2bCharge").asInt() : 0
                )
        ), playerId);
    }

    /**
     * 处理攻击（增强版 - 支持 ACK 和验证）
     */
    private void handleAttack(WebSocketSession session, JsonNode data) throws IOException {
        String fromPlayer = data.get("fromPlayer").asText();
        String toPlayer = data.get("toPlayer").asText();
        String roomId = data.get("roomId").asText();
        JsonNode attack = data.get("attack");

        // 新增：攻击 ID（用于 ACK 确认）
        String attackId = data.has("attackId") ? data.get("attackId").asText() : UUID.randomUUID().toString();

        Room room = roomManager.getRoom(roomId);
        if (room == null) {
            return;
        }

        Player from = room.getPlayer(fromPlayer);
        Player to = room.getPlayer(toPlayer);

        if (from == null || to == null) {
            return;
        }

        // 1. 发送确认给发送方（ACK）
        sendMessage(session, "attack_ack", ImmutableMap.of(
                "attackId", attackId,
                "serverTime", System.currentTimeMillis()
        ));

        // 2. 基本验证（防止明显的作弊）
        int sent = attack.get("sent").asInt();
        int damage = attack.get("damage").asInt();

        // 验证：单次攻击不应超过 30 行
        if (sent < 0 || sent > 30) {
            logger.warn("玩家 {} 发送异常攻击: sent={}", from.getPlayerName(), sent);
            sent = Math.max(0, Math.min(sent, 30));
        }

        // 验证：damage 应该大于等于 sent
        if (damage < sent) {
            logger.warn("玩家 {} 发送异常攻击: damage={}, sent={}", from.getPlayerName(), damage, sent);
            damage = sent;
        }

        // 优先使用客户端传来的洞口（确保连消时洞口一致性），如果没有则由服务端随机生成
        final int finalHoleColumn = attack.has("holeColumn") ?
                attack.get("holeColumn").asInt() : random.nextInt(10);

        final int finalSent = sent;
        final int finalDamage = damage;

        logger.info("玩家 {} 攻击 {}，伤害: {}, 洞口: {}", from.getPlayerName(), to.getPlayerName(),
                finalSent, finalHoleColumn);

        // 3. 延迟转发（模拟网络传输延迟，增加博弈感）
        // 默认 333ms，可配置
        int networkDelay = 333; // TODO: 可以从房间配置读取

        scheduler.schedule(() -> {
            try {
                Map<String, Object> attackData = new HashMap<>();
                attackData.put("damage", finalDamage);
                attackData.put("sent", finalSent);
                attackData.put("cancelled", attack.get("cancelled").asInt());
                attackData.put("actionType", attack.get("actionType").asText());
                attackData.put("combo", attack.get("combo").asInt());
                attackData.put("b2bLevel", attack.get("b2bLevel").asInt());

                // 新增：转发 B2B 充能状态（Surge）
                if (attack.has("b2bCharge")) {
                    attackData.put("b2bCharge", attack.get("b2bCharge").asInt());
                }

                // 🔑 关键修复：转发 structure 字段
                // 如果客户端传了 structure（复杂攻击结构），必须原样转发给接收方
                // 否则接收方只能收到单一的 holeColumn，导致所有垃圾行洞口一致
                if (attack.has("structure")) {
                    attackData.put("structure", objectMapper.convertValue(attack.get("structure"), List.class));
                }

                attackData.put("holeColumn", finalHoleColumn);

                sendMessage(to.getSession(), "attack", ImmutableMap.of(
                        "attackId", attackId,
                        "fromPlayer", fromPlayer,
                        "fromPlayerName", from.getPlayerName(),
                        "attack", attackData,
                        "serverTime", System.currentTimeMillis()
                ));
            } catch (IOException e) {
                logger.error("转发攻击失败", e);
            }
        }, networkDelay, TimeUnit.MILLISECONDS);
    }

    /**
     * NEW: 处理棋盘快照（转发给对手）
     */
    private void handleBoardSnapshot(WebSocketSession session, JsonNode data) throws IOException {
        String playerId = data.get("playerId").asText();
        String roomId = data.get("roomId").asText();
        JsonNode snapshot = data.get("snapshot");

        Room room = roomManager.getRoom(roomId);
        if (room == null) {
            return;
        }

        Player player = room.getPlayer(playerId);
        if (player == null) {
            return;
        }

        // 获取对手
        Player opponent = room.getOpponent(playerId);
        if (opponent == null || opponent.getSession() == null) {
            return;
        }

        // 转发快照给对手（不需要延迟，快照不影响游戏平衡）
        // 使用 treeToValue 保持嵌套数组结构（如 shape 二维数组）
        sendMessage(opponent.getSession(), "board_snapshot", ImmutableMap.of(
                "playerId", playerId,
                "playerName", player.getPlayerName(),
                "snapshot", objectMapper.treeToValue(snapshot, Object.class)
        ));
    }

    /**
     * 连接关闭
     */
    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) throws Exception {
        logger.info("WebSocket连接关闭: {}, 状态: {}", session.getId(), status);

        Player player = playerManager.getPlayerBySession(session);
        if (player != null) {
            logger.info("玩家 {} ({}) 断开连接", player.getPlayerName(), player.getPlayerId());

            // 离开房间
            if (player.getRoomId() != null) {
                Room room = roomManager.getRoom(player.getRoomId());
                if (room != null) {
                    logger.info("玩家 {} 从房间 {} 中断开", player.getPlayerName(), room.getRoomName());

                    // 如果游戏正在进行，断开者判负
                    if (room.getStatus() == RoomStatus.PLAYING) {
                        Player opponent = room.getOpponent(player.getPlayerId());
                        if (opponent != null) {
                            logger.info("游戏中断开，玩家 {} 判负，玩家 {} 获胜", player.getPlayerName(), opponent.getPlayerName());
                            broadcastToRoom(room, "game_end", ImmutableMap.of(
                                    "roomId", room.getRoomId(),
                                    "winnerId", opponent.getPlayerId(),
                                    "winnerName", opponent.getPlayerName(),
                                    "loserId", player.getPlayerId(),
                                    "loserName", player.getPlayerName(),
                                    "reason", "disconnect"
                            ), null);
                        }
                        room.setStatus(RoomStatus.WAITING);
                    }

                    room.removePlayer(player.getPlayerId());

                    // 广播玩家离开
                    broadcastToRoom(room, "player_left", ImmutableMap.of(
                            "playerId", player.getPlayerId(),
                            "playerName", player.getPlayerName(),
                            "reason", "disconnected"
                    ), null);

                    // 房主断开处理
                    if (player.getPlayerId().equals(room.getOwnerId())) {
                        if (room.isEmpty()) {
                            // 房间空了，删除房间
                            logger.info("房间 {} 因房主断开且无其他玩家而删除", room.getRoomName());
                            roomManager.removeRoom(player.getRoomId());
                        } else {
                            // 房间还有其他玩家，转移房主
                            Player newOwner = room.getPlayers().stream().findFirst().orElse(null);
                            if (newOwner != null) {
                                room.setOwnerId(newOwner.getPlayerId());
                                room.setOwnerName(newOwner.getPlayerName());
                                newOwner.setReady(true); // 新房主默认准备
                                logger.info("房间 {} 房主转移给 {}", room.getRoomName(), newOwner.getPlayerName());

                                // 1. 通知房间内所有人房主变更
                                broadcastToRoom(room, "owner_changed", ImmutableMap.of(
                                        "roomId", room.getRoomId(),
                                        "newOwnerId", newOwner.getPlayerId(),
                                        "newOwnerName", newOwner.getPlayerName()
                                ), null);

                                // 2. 广播新房主的准备状态（房主默认准备）
                                broadcastToRoom(room, "player_ready", ImmutableMap.of(
                                        "playerId", newOwner.getPlayerId(),
                                        "playerName", newOwner.getPlayerName(),
                                        "isReady", true
                                ), null);
                            }
                        }
                    } else if (room.isEmpty()) {
                        // 非房主离开但房间空了，删除房间
                        logger.info("房间 {} 因变空而删除", room.getRoomName());
                        roomManager.removeRoom(player.getRoomId());
                    }

                    broadcastRoomListUpdate();
                }
            }

            // 移除玩家
            playerManager.removePlayer(player.getPlayerId());
        }
    }

    /**
     * 传输错误
     */
    @Override
    public void handleTransportError(WebSocketSession session, Throwable exception) throws Exception {
        logger.error("WebSocket传输错误: {}", session.getId(), exception);
    }

    /**
     * 发送消息（线程安全）
     */
    private void sendMessage(WebSocketSession session, String type, Map<String, Object> data) throws IOException {
        if (session.isOpen()) {
            synchronized (session) {
                // 双重检查，确保会话仍然打开
                if (session.isOpen()) {
                    ObjectNode message = objectMapper.createObjectNode();
                    message.put("type", type);
                    message.set("data", objectMapper.valueToTree(data));
                    message.put("timestamp", System.currentTimeMillis());

                    session.sendMessage(new TextMessage(objectMapper.writeValueAsString(message)));
                }
            }
        }
    }

    /**
     * 发送错误消息
     */
    private void sendError(WebSocketSession session, String code, String message) throws IOException {
        sendMessage(session, "error", ImmutableMap.of(
                "code", code,
                "message", message
        ));
    }

    /**
     * 广播到房间（线程安全）
     */
    private void broadcastToRoom(Room room, String type, Map<String, Object> data, String excludePlayerId) {
        for (Player player : room.getPlayers()) {
            if (excludePlayerId != null && player.getPlayerId().equals(excludePlayerId)) {
                continue;
            }

            try {
                WebSocketSession session = player.getSession();
                if (session != null && session.isOpen()) {
                    sendMessage(session, type, data);
                }
            } catch (IOException e) {
                logger.error("广播消息失败: {}, 玩家: {}", e.getMessage(), player.getPlayerName());
            } catch (Exception e) {
                logger.error("广播消息时发生未知错误: {}, 玩家: {}", e.getMessage(), player.getPlayerName());
            }
        }
    }

    /**
     * 广播房间列表更新给所有在线玩家（线程安全）
     */
    private void broadcastRoomListUpdate() {
        try {
            List<Room> rooms = roomManager.getWaitingRooms();
            List<Map<String, Object>> roomList = new ArrayList<>();

            for (Room room : rooms) {
                Map<String, Object> roomData = new HashMap<>();
                roomData.put("roomId", room.getRoomId());
                roomData.put("roomName", room.getRoomName());
                roomData.put("playerCount", room.getPlayerCount());
                roomData.put("maxPlayers", room.getMaxPlayers());
                roomData.put("status", room.getStatus().name().toLowerCase());
                roomData.put("createdAt", room.getCreatedAt());
                roomData.put("maxScoreGap", room.getMaxScoreGap());  // 新增：分差阈值
                roomData.put("preset", room.getPreset());  // 新增：难度预设
                roomList.add(roomData);
            }

            Map<String, Object> data = ImmutableMap.of("rooms", roomList);

            for (Player player : playerManager.getAllPlayers()) {
                try {
                    WebSocketSession session = player.getSession();
                    if (session != null && session.isOpen()) {
                        sendMessage(session, "room_list", data);
                    }
                } catch (IOException e) {
                    logger.error("广播房间列表给玩家失败: {}, 玩家: {}", e.getMessage(), player.getPlayerName());
                } catch (Exception e) {
                    logger.error("广播房间列表时发生未知错误: {}, 玩家: {}", e.getMessage(), player.getPlayerName());
                }
            }
        } catch (Exception e) {
            logger.error("广播房间列表更新失败", e);
        }
    }

    /**
     * 定时清理超时连接和空房间（每60秒）
     */
    @Scheduled(fixedRate = 60000)
    public void cleanupTask() {
        // 清理超时玩家
        List<Player> timeoutPlayers = playerManager.cleanTimeoutPlayers();
        if (!timeoutPlayers.isEmpty()) {
            logger.info("清理超时玩家: {}", timeoutPlayers.size());
        }

        // 清理空房间
        roomManager.cleanEmptyRooms();

        // 输出统计信息
        logger.info("当前在线玩家: {}, 房间数: {}", playerManager.getPlayerCount(), roomManager.getRoomCount());
    }
}
