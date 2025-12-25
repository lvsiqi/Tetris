package com.lvsiqi.gameserver.websocket.entity;

import lombok.Data;
import org.springframework.web.socket.WebSocketSession;

/**
 * 玩家实体
 */
@Data
public class Player {
    private String playerId;         // 玩家ID
    private String playerName;       // 玩家名称
    private String roomId;           // 所在房间ID
    private PlayerState state;       // 游戏状态
    private WebSocketSession session; // WebSocket会话
    private Long connectedAt;        // 连接时间戳
    private Long lastHeartbeat;      // 最后心跳时间
    private boolean ready;

    public Player() {
        this.state = new PlayerState();
        this.connectedAt = System.currentTimeMillis();
        this.lastHeartbeat = System.currentTimeMillis();
    }

    public Player(String playerId, String playerName, WebSocketSession session) {
        this();
        this.playerId = playerId;
        this.playerName = playerName;
        this.session = session;
    }

    /**
     * 更新心跳时间
     */
    public void updateHeartbeat() {
        this.lastHeartbeat = System.currentTimeMillis();
    }

    /**
     * 检查是否超时（60秒）
     */
    public boolean isTimeout() {
        return System.currentTimeMillis() - lastHeartbeat > 60000;
    }
}
