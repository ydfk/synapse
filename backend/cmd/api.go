/*
 * @Description: Copyright (c) ydfk. All rights reserved
 * @Author: ydfk
 * @Date: 2025-06-10 11:23:18
 * @LastEditors: ydfk
 * @LastEditTime: 2025-06-10 16:37:23
 */
package main

import (
	"go-fiber-starter/internal/api/assistant"
	"go-fiber-starter/internal/api/auth"
	"go-fiber-starter/internal/api/common"
	"go-fiber-starter/internal/api/health"
	"go-fiber-starter/internal/api/library"
	"go-fiber-starter/internal/api/media"
	"go-fiber-starter/internal/api/study"
	"go-fiber-starter/internal/service"
	"go-fiber-starter/pkg/config"
	"go-fiber-starter/pkg/logger"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humafiber"
	"github.com/gofiber/fiber/v3"
	"github.com/gofiber/fiber/v3/middleware/cors"
	fiberLogger "github.com/gofiber/fiber/v3/middleware/logger"
	"github.com/gofiber/fiber/v3/middleware/recover"
)

func newApp() *fiber.App { return newAppWithClient(service.AIClient{}) }
func newAppWithClient(client service.AIClient) *fiber.App {
	huma.NewError = common.NewProblem
	app := fiber.New(fiber.Config{BodyLimit: 8 << 20})
	app.Use(recover.New())
	if origins := config.Current.App.AllowedOrigins; len(origins) > 0 {
		app.Use(cors.New(cors.Config{AllowOrigins: origins, AllowMethods: []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"}, AllowHeaders: []string{"Authorization", "Content-Type", "Accept"}, ExposeHeaders: []string{"Content-Disposition"}}))
	}
	app.Use(fiberLogger.New(fiberLogger.Config{
		Format: "${ip} ${status} ${latency} ${method} ${path}\n",
		Stream: logger.GetFiberLogWriter(),
	}))

	humaConfig := huma.DefaultConfig("Go Fiber Starter API", "1.0.0")
	humaConfig.CreateHooks = nil
	humaConfig.SchemasPath = ""
	humaConfig.Info.Description = "基于 Fiber v3 与 Huma 的 OpenAPI 3.1 code-first API"
	humaConfig.Components.SecuritySchemes = map[string]*huma.SecurityScheme{
		auth.BearerAuthScheme: {
			Type:         "http",
			Scheme:       "bearer",
			BearerFormat: "JWT",
		},
	}
	humaAPI := humafiber.New(app, humaConfig)
	humaAPI.UseMiddleware(auth.NewAuthMiddleware(humaAPI))
	health.RegisterRoutes(humaAPI)
	auth.RegisterRoutes(humaAPI)
	library.RegisterRoutes(humaAPI)
	media.RegisterRoutes(humaAPI)
	study.RegisterRoutes(humaAPI)
	assistant.RegisterWithClient(humaAPI, client)

	return app
}
func api() {
	app := newApp()
	if err := app.Listen(":" + config.Current.App.Port); err != nil {
		logger.Fatal("启动服务器失败: %v", err)
	} else {
		logger.Info("服务器启动成功: http://127.0.0.1:%v", config.Current.App.Port)
		logger.Info("API 文档: http://127.0.0.1:%v/docs", config.Current.App.Port)
	}
}
