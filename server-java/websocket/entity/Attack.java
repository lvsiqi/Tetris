package com.lvsiqi.gameserver.websocket.entity;

import lombok.Data;

/**
 * 攻击数据实体
 */
@Data
public class Attack {
    private String attackId;      // 攻击ID
    private String fromPlayer;    // 发送玩家ID
    private String toPlayer;      // 目标玩家ID
    private String roomId;        // 房间ID
    private Integer damage;       // 总伤害
    private Integer sent;         // 实际发送
    private Integer cancelled;    // 抵消数量
    private String actionType;    // 动作类型
    private Integer combo;        // Combo
    private Integer b2bLevel;     // B2B等级
    private Integer holeColumn;   // 洞口列（服务端生成）
    private Long createdAt;       // 创建时间戳
    private Long deliverAt;       // 交付时间戳

    public Attack() {
        this.createdAt = System.currentTimeMillis();
    }
}
