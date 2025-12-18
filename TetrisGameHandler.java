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

    public TetrisGameHandler(PlayerManager playerManager, RoomManager roomManager) {
        this.playerManager = playerManager;
        this.roomManager = roomManager;
    }

    /**
     * 连接建立
     */
    @Override
    public void afterConnectionEstablished(WebSocketSession session) throws Exception {
        logger.info("WebSocket连接建立: {}", session.getId());

        // 发送连接成功消息
        sendMessage(session, "connected", ImmutableMap.of(
                "playerId", session.getId(), // 临时使用sessionId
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
                case "player_state":
                    handlePlayerState(session, data);
                    break;
                case "attack":
                    handleAttack(session, data);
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
        String playerName = data.get("playerName").asText();

        // 创建玩家
        Player player = playerManager.addPlayer(playerName, session);

        // 创建房间
        Room room = roomManager.createRoom(roomName, player.getPlayerId(), playerName);

        // 添加玩家到房间
        room.addPlayer(player);

        logger.info("玩家 {} 创建房间: {}", playerName, roomName);

        // 响应
        sendMessage(session, "room_created", ImmutableMap.of(
                "roomId", room.getRoomId(),
                "roomName", room.getRoomName(),
                "playerId", player.getPlayerId(),
                "playerName", player.getPlayerName(),
                "createdAt", room.getCreatedAt()
        ));
    }

    /**
     * 加入房间
     */
    private void handleJoinRoom(WebSocketSession session, JsonNode data) throws IOException {
        String roomId = data.get("roomId").asText();
        String playerName = data.get("playerName").asText();

        Room room = roomManager.getRoom(roomId);

        if (room == null) {
            sendError(session, "ROOM_NOT_FOUND", "房间不存在");
            return;
        }

        if (room.isFull()) {
            sendError(session, "ROOM_FULL", "房间已满");
            return;
        }

        // 创建玩家
        Player player = playerManager.addPlayer(playerName, session);

        // 添加玩家到房间
        room.addPlayer(player);

        // 获取对手
        Player opponent = room.getOpponent(player.getPlayerId());

        logger.info("玩家 {} 加入房间: {}", playerName, roomId);

        // 响应给加入者
        sendMessage(session, "room_joined", ImmutableMap.of(
                "roomId", room.getRoomId(),
                "playerId", player.getPlayerId(),
                "playerName", player.getPlayerName(),
                "opponentId", opponent != null ? opponent.getPlayerId() : "",
                "opponentName", opponent != null ? opponent.getPlayerName() : ""
        ));

        // 广播给房间内其他玩家
        broadcastToRoom(room, "player_joined", ImmutableMap.of(
                "playerId", player.getPlayerId(),
                "playerName", player.getPlayerName(),
                "roomId", room.getRoomId()
        ), player.getPlayerId());
    }

    /**
     * 离开房间
     */
    private void handleLeaveRoom(WebSocketSession session, JsonNode data) throws IOException {
        String roomId = data.get("roomId").asText();
        String playerId = data.get("playerId").asText();

        Room room = roomManager.getRoom(roomId);
        if (room == null) {
            return;
        }

        Player player = room.getPlayer(playerId);
        if (player == null) {
            return;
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

        // 如果房主离开或房间空了，删除房间
        if (playerId.equals(room.getOwnerId()) || room.isEmpty()) {
            roomManager.removeRoom(roomId);
        }
    }

    /**
     * 获取房间列表
     */
    private void handleGetRoomList(WebSocketSession session) throws IOException {
        List<Room> rooms = roomManager.getWaitingRooms();
        List<Map<String, Object>> roomList = new ArrayList<>();

        for (Room room : rooms) {
            roomList.add(ImmutableMap.of(
                    "roomId", room.getRoomId(),
                    "roomName", room.getRoomName(),
                    "playerCount", room.getPlayerCount(),
                    "maxPlayers", room.getMaxPlayers(),
                    "status", room.getStatus().name().toLowerCase(),
                    "createdAt", room.getCreatedAt()
            ));
        }

        sendMessage(session, "room_list", ImmutableMap.of("rooms", roomList));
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

        room.setStatus(RoomStatus.PLAYING);
        room.setStartedAt(System.currentTimeMillis());

        logger.info("房间 {} 游戏开始", roomId);

        // 广播游戏开始（3秒倒计时）
        broadcastToRoom(room, "game_start", ImmutableMap.of(
                "roomId", roomId,
                "countdown", 3,
                "startTime", System.currentTimeMillis() + 3000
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
                        "pendingGarbage", playerState.getPendingGarbage()
                )
        ), playerId);
    }

    /**
     * 处理攻击（延迟333ms转发）
     */
    private void handleAttack(WebSocketSession session, JsonNode data) throws IOException {
        String fromPlayer = data.get("fromPlayer").asText();
        String toPlayer = data.get("toPlayer").asText();
        String roomId = data.get("roomId").asText();
        JsonNode attack = data.get("attack");

        Room room = roomManager.getRoom(roomId);
        if (room == null) {
            return;
        }

        Player from = room.getPlayer(fromPlayer);
        Player to = room.getPlayer(toPlayer);

        if (from == null || to == null) {
            return;
        }

        // 优先使用客户端传来的洞口（确保连消时洞口一致性），如果没有则由服务端随机生成
        final int finalHoleColumn = attack.has("holeColumn") ? 
                attack.get("holeColumn").asInt() : random.nextInt(10);

        logger.info("玩家 {} 攻击 {}，伤害: {}, 洞口: {}", from.getPlayerName(), to.getPlayerName(), 
                attack.get("sent").asInt(), finalHoleColumn);

        // 延迟333ms转发（模拟网络传输延迟，增加博弈感）
        scheduler.schedule(() -> {
            try {
                Map<String, Object> attackData = new HashMap<>();
                attackData.put("damage", attack.get("damage").asInt());
                attackData.put("sent", attack.get("sent").asInt());
                attackData.put("cancelled", attack.get("cancelled").asInt());
                attackData.put("actionType", attack.get("actionType").asText());
                attackData.put("combo", attack.get("combo").asInt());
                attackData.put("b2bLevel", attack.get("b2bLevel").asInt());
                attackData.put("holeColumn", finalHoleColumn);

                sendMessage(to.getSession(), "attack", ImmutableMap.of(
                        "fromPlayer", fromPlayer,
                        "fromPlayerName", from.getPlayerName(),
                        "attack", attackData,
                        "serverTime", System.currentTimeMillis()
                ));
            } catch (IOException e) {
                logger.error("转发攻击失败", e);
            }
        }, 333, TimeUnit.MILLISECONDS);
    }

    /**
     * 连接关闭
     */
    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) throws Exception {
        logger.info("WebSocket连接关闭: {}, 状态: {}", session.getId(), status);

        Player player = playerManager.getPlayerBySession(session);
        if (player != null) {
            // 离开房间
            if (player.getRoomId() != null) {
                Room room = roomManager.getRoom(player.getRoomId());
                if (room != null) {
                    room.removePlayer(player.getPlayerId());

                    // 广播
                    broadcastToRoom(room, "player_left", ImmutableMap.of(
                            "playerId", player.getPlayerId(),
                            "playerName", player.getPlayerName(),
                            "reason", "disconnected"
                    ), null);

                    // 删除空房间
                    if (room.isEmpty()) {
                        roomManager.removeRoom(player.getRoomId());
                    }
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
     * 发送消息
     */
    private void sendMessage(WebSocketSession session, String type, Map<String, Object> data) throws IOException {
        if (session.isOpen()) {
            ObjectNode message = objectMapper.createObjectNode();
            message.put("type", type);
            message.set("data", objectMapper.valueToTree(data));
            message.put("timestamp", System.currentTimeMillis());

            session.sendMessage(new TextMessage(objectMapper.writeValueAsString(message)));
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
     * 广播到房间
     */
    private void broadcastToRoom(Room room, String type, Map<String, Object> data, String excludePlayerId) {
        for (Player player : room.getPlayers()) {
            if (excludePlayerId != null && player.getPlayerId().equals(excludePlayerId)) {
                continue;
            }

            try {
                sendMessage(player.getSession(), type, data);
            } catch (IOException e) {
                logger.error("广播消息失败: {}", player.getPlayerName(), e);
            }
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
