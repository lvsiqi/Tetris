package com.lvsiqi.gameserver.websocket.manager;

import com.lvsiqi.gameserver.websocket.entity.Room;
import org.springframework.stereotype.Component;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

/**
 * 房间管理器
 */
@Component
public class RoomManager {

    // 所有房间 <roomId, Room>
    private final Map<String, Room> rooms = new ConcurrentHashMap<>();

    /**
     * 创建房间
     */
    public Room createRoom(String roomName, String ownerId, String ownerName) {
        return createRoom(roomName, ownerId, ownerName, 0);
    }

    /**
     * 创建房间（带分差阈值）
     */
    public Room createRoom(String roomName, String ownerId, String ownerName, Integer maxScoreGap) {
        return createRoom(roomName, ownerId, ownerName, maxScoreGap, "standard");
    }

    /**
     * 创建房间（带分差阈值和难度预设）
     */
    public Room createRoom(String roomName, String ownerId, String ownerName, Integer maxScoreGap, String preset) {
        String roomId = UUID.randomUUID().toString();
        Room room = new Room(roomId, roomName, ownerId, maxScoreGap, preset);
        room.setOwnerName(ownerName);  // 设置房主名称
        rooms.put(roomId, room);
        return room;
    }

    /**
     * 获取房间
     */
    public Room getRoom(String roomId) {
        return rooms.get(roomId);
    }

    /**
     * 删除房间
     */
    public void removeRoom(String roomId) {
        rooms.remove(roomId);
    }

    /**
     * 获取所有房间列表
     */
    public List<Room> getRoomList() {
        return new ArrayList<>(rooms.values());
    }

    /**
     * 获取等待中的房间列表
     */
    public List<Room> getWaitingRooms() {
        return rooms.values().stream()
                .filter(room -> room.getStatus() == com.lvsiqi.gameserver.websocket.entity.RoomStatus.WAITING)
                .collect(Collectors.toList());
    }

    /**
     * 清理空房间
     */
    public void cleanEmptyRooms() {
        List<String> emptyRoomIds = new ArrayList<>();

        for (Map.Entry<String, Room> entry : rooms.entrySet()) {
            Room room = entry.getValue();
            // 空房间超过5分钟，自动删除
            if (room.isEmpty() && System.currentTimeMillis() - room.getCreatedAt() > 300000) {
                emptyRoomIds.add(entry.getKey());
            }
        }

        emptyRoomIds.forEach(rooms::remove);
    }

    /**
     * 获取房间总数
     */
    public int getRoomCount() {
        return rooms.size();
    }
}
