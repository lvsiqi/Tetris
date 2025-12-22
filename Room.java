package com.lvsiqi.gameserver.websocket.entity;

import lombok.Data;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * 游戏房间实体
 */
@Data
public class Room {
    private String roomId;           // 房间ID
    private String roomName;         // 房间名称
    private String ownerId;          // 房主ID
    private String ownerName;        // 房主名称
    private List<Player> players;    // 玩家列表
    private RoomStatus status;       // 房间状态
    private Long createdAt;          // 创建时间戳
    private Long startedAt;          // 游戏开始时间戳
    private Integer maxPlayers;      // 最大玩家数
    private Integer maxScoreGap;     // 分差判负阈值（0表示禁用）
    private String preset;           // 游戏难度预设（standard/casual/competitive等）

    public Room() {
        this.players = new CopyOnWriteArrayList<>();
        this.status = RoomStatus.WAITING;
        this.createdAt = System.currentTimeMillis();
        this.maxPlayers = 2; // 默认2人房间
        this.maxScoreGap = 0; // 默认禁用分差判负
        this.preset = "standard"; // 默认标准模式
    }

    public Room(String roomId, String roomName, String ownerId) {
        this();
        this.roomId = roomId;
        this.roomName = roomName;
        this.ownerId = ownerId;
    }

    public Room(String roomId, String roomName, String ownerId, Integer maxScoreGap) {
        this(roomId, roomName, ownerId);
        this.maxScoreGap = maxScoreGap != null ? maxScoreGap : 0;
    }

    public Room(String roomId, String roomName, String ownerId, Integer maxScoreGap, String preset) {
        this(roomId, roomName, ownerId, maxScoreGap);
        this.preset = preset != null ? preset : "standard";
    }

    /**
     * 添加玩家到房间
     */
    public boolean addPlayer(Player player) {
        if (players.size() >= maxPlayers) {
            return false;
        }
        players.add(player);
        player.setRoomId(this.roomId);
        return true;
    }

    /**
     * 移除玩家
     */
    public void removePlayer(String playerId) {
        players.removeIf(p -> p.getPlayerId().equals(playerId));
    }

    /**
     * 根据ID获取玩家
     */
    public Player getPlayer(String playerId) {
        return players.stream()
                .filter(p -> p.getPlayerId().equals(playerId))
                .findFirst()
                .orElse(null);
    }

    /**
     * 获取对手
     */
    public Player getOpponent(String playerId) {
        return players.stream()
                .filter(p -> !p.getPlayerId().equals(playerId))
                .findFirst()
                .orElse(null);
    }

    /**
     * 房间是否已满
     */
    public boolean isFull() {
        return players.size() >= maxPlayers;
    }

    /**
     * 房间是否为空
     */
    public boolean isEmpty() {
        return players.isEmpty();
    }

    /**
     * 获取玩家数量
     */
    public int getPlayerCount() {
        return players.size();
    }
}
