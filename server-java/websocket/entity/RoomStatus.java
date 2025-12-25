package com.lvsiqi.gameserver.websocket.entity;

/**
 * 房间状态枚举
 */
public enum RoomStatus {
    WAITING,   // 等待玩家加入
    PLAYING,   // 游戏进行中
    FINISHED   // 游戏已结束
}
