package com.lvsiqi.gameserver.websocket.manager;

import com.lvsiqi.gameserver.websocket.entity.Player;
import com.lvsiqi.gameserver.websocket.entity.Room;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.WebSocketSession;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 玩家管理器
 */
@Component
public class PlayerManager {

    private static final Logger logger = LoggerFactory.getLogger(PlayerManager.class);
    
    private final RoomManager roomManager;

    // 所有在线玩家 <playerId, Player>
    private final Map<String, Player> players = new ConcurrentHashMap<>();

    // Session到Player的映射 <sessionId, playerId>
    private final Map<String, String> sessionToPlayer = new ConcurrentHashMap<>();

    public PlayerManager(RoomManager roomManager) {
        this.roomManager = roomManager;
    }

    /**
     * 添加玩家
     */
    public Player addPlayer(String playerName, WebSocketSession session) {
        String playerId = UUID.randomUUID().toString();
        Player player = new Player(playerId, playerName, session);
        players.put(playerId, player);
        sessionToPlayer.put(session.getId(), playerId);
        return player;
    }

    /**
     * 获取玩家
     */
    public Player getPlayer(String playerId) {
        return players.get(playerId);
    }

    /**
     * 根据Session获取玩家
     */
    public Player getPlayerBySession(WebSocketSession session) {
        String playerId = sessionToPlayer.get(session.getId());
        return playerId != null ? players.get(playerId) : null;
    }

    /**
     * 移除玩家
     */
    public void removePlayer(String playerId) {
        Player player = players.remove(playerId);
        if (player != null && player.getSession() != null) {
            sessionToPlayer.remove(player.getSession().getId());
        }
    }

    /**
     * 根据Session移除玩家
     */
    public void removePlayerBySession(WebSocketSession session) {
        String playerId = sessionToPlayer.remove(session.getId());
        if (playerId != null) {
            players.remove(playerId);
        }
    }

    /**
     * 获取所有在线玩家
     */
    public Collection<Player> getAllPlayers() {
        return players.values();
    }

    /**
     * 清理超时玩家（增强版：同时处理房间清理）
     */
    public List<Player> cleanTimeoutPlayers() {
        List<Player> timeoutPlayers = new ArrayList<>();

        for (Player player : players.values()) {
            if (player.isTimeout()) {
                timeoutPlayers.add(player);
                
                // 如果玩家在房间中，需要先从房间移除
                String roomId = player.getRoomId();
                if (roomId != null) {
                    Room room = roomManager.getRoom(roomId);
                    if (room != null) {
                        logger.info("清理超时玩家 {} 从房间 {} 中移除", player.getPlayerName(), roomId);
                        
                        // 从房间移除玩家
                        room.removePlayer(player.getPlayerId());
                        
                        // 如果房间变空，删除房间
                        if (room.isEmpty()) {
                            logger.info("房间 {} 因玩家超时而变空，删除房间", roomId);
                            roomManager.removeRoom(roomId);
                        }
                    }
                }
            }
        }

        // 批量移除超时玩家
        timeoutPlayers.forEach(player -> removePlayer(player.getPlayerId()));

        return timeoutPlayers;
    }

    /**
     * 获取在线玩家数量
     */
    public int getPlayerCount() {
        return players.size();
    }
}
