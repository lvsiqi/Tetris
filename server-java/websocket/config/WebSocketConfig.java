package com.lvsiqi.gameserver.websocket.config;

import com.lvsiqi.gameserver.websocket.handler.TetrisGameHandler;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.*;

/**
 * WebSocket 配置类
 */
@Configuration
@EnableWebSocket
public class WebSocketConfig implements WebSocketConfigurer {

    private final TetrisGameHandler tetrisGameHandler;

    public WebSocketConfig(TetrisGameHandler tetrisGameHandler) {
        this.tetrisGameHandler = tetrisGameHandler;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(tetrisGameHandler, "/tetris/game")
                .setAllowedOrigins("*"); // 允许所有跨域访问
    }
}
