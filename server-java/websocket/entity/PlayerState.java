package com.lvsiqi.gameserver.websocket.entity;

import lombok.Data;

/**
 * 玩家游戏状态
 */
@Data
public class PlayerState {
    private Integer score = 0;           // 分数
    private Integer lines = 0;           // 行数
    private Integer level = 1;           // 等级
    private Integer combo = 0;           // Combo
    private Integer b2bLevel = 0;        // B2B等级
    private Integer pendingGarbage = 0;  // 待接收垃圾行数
}
