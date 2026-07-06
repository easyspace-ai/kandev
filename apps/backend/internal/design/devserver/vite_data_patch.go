package devserver

import (
	"regexp"
	"strings"
)

const (
	apiProxyWithBypass = `"/api": {
        target: backendUrl,
        changeOrigin: true,
        bypass: luckablePreviewBypass,
      },`
	apiProxyWithoutBypass = `"/api": {
        target: backendUrl,
        changeOrigin: true,
      },`
)

func patchPreviewBypassBlock(viteConfig string) (string, bool) {
	if strings.Contains(viteConfig, previewBypassMarker) {
		return viteConfig, false
	}
	viteConfig = ensurePreviewBypassFunction(viteConfig)
	before := viteConfig
	viteConfig = strings.Replace(viteConfig, apiProxyWithoutBypass+",", apiProxyWithBypass, 1)
	if viteConfig == before {
		viteConfig = strings.Replace(viteConfig, strings.TrimSuffix(apiProxyWithoutBypass, ","), apiProxyWithBypass, 1)
	}
	return viteConfig, viteConfig != before
}

func patchDataTokenPlugin(viteConfig string) (string, bool) {
	changed := false
	if pluginTypeImport.MatchString(viteConfig) && !strings.Contains(viteConfig, "type Plugin") {
		viteConfig = pluginTypeImport.ReplaceAllString(viteConfig, `import { defineConfig, type Plugin } from "vite"`)
		changed = true
	}
	if !strings.Contains(viteConfig, dataTokenPluginMarker) {
		if loc := defineConfigRe.FindStringIndex(viteConfig); loc != nil {
			viteConfig = viteConfig[:loc[0]] + strings.TrimLeft(viteDataBootstrap, "\n") + "\n" + viteConfig[loc[0]:]
		} else {
			viteConfig = strings.TrimLeft(viteDataBootstrap, "\n") + "\n" + viteConfig
		}
		changed = true
	}
	if strings.Contains(viteConfig, dataTokenPluginMarker+"(),") {
		return viteConfig, changed
	}
	switch {
	case strings.Contains(viteConfig, "luckableSourceAnnotations()"):
		viteConfig = strings.Replace(viteConfig, "luckableSourceAnnotations()", dataTokenPluginMarker+"(),\n    luckableSourceAnnotations()", 1)
		return viteConfig, true
	case strings.Contains(viteConfig, "react()"):
		viteConfig = strings.Replace(viteConfig, "react()", dataTokenPluginMarker+"(),\n    react()", 1)
		return viteConfig, true
	default:
		if idx := pluginsArrayRe.FindStringIndex(viteConfig); idx != nil {
			insertAt := idx[1]
			viteConfig = viteConfig[:insertAt] + "\n    " + dataTokenPluginMarker + "()," + viteConfig[insertAt:]
			return viteConfig, true
		}
	}
	return viteConfig, changed
}

func patchDataProxy(viteConfig string) (string, bool) {
	viteConfig = ensurePreviewBypassFunction(viteConfig)
	if strings.Contains(viteConfig, "proxy:") {
		if strings.Contains(viteConfig, dataProxyMarker) {
			return viteConfig, false
		}
		next := strings.Replace(viteConfig, "proxy: {", "proxy: {"+apiProxyBlock, 1)
		return next, next != viteConfig
	}
	if !strings.Contains(viteConfig, "server:") {
		return viteConfig, false
	}
	proxyBlock := `
    proxy: {` + apiProxyBlock + `
    },`
	serverRe := regexp.MustCompile(`server\s*:\s*\{`)
	if idx := serverRe.FindStringIndex(viteConfig); idx != nil {
		insertAt := idx[1]
		next := viteConfig[:insertAt] + proxyBlock + viteConfig[insertAt:]
		return next, true
	}
	return viteConfig, false
}

func patchViteDataConfig(viteConfig string) (string, bool) {
	needsPlugin := !strings.Contains(viteConfig, dataTokenPluginMarker)
	needsProxy := !strings.Contains(viteConfig, dataProxyMarker)
	needsBypass := strings.Contains(viteConfig, dataProxyMarker) && !strings.Contains(viteConfig, previewBypassMarker)
	needsDashboardDeps := !strings.Contains(viteConfig, dashboardOptimizeMarker) &&
		strings.Contains(viteConfig, "optimizeDeps:") &&
		strings.Contains(viteConfig, "optimizeDeps: {")
	if !needsPlugin && !needsProxy && !needsBypass && !needsDashboardDeps {
		return viteConfig, false
	}

	changed := false
	if needsBypass {
		var blockChanged bool
		viteConfig, blockChanged = patchPreviewBypassBlock(viteConfig)
		changed = changed || blockChanged
	}
	if needsPlugin {
		var pluginChanged bool
		viteConfig, pluginChanged = patchDataTokenPlugin(viteConfig)
		changed = changed || pluginChanged
	}
	if needsProxy {
		var proxyChanged bool
		viteConfig, proxyChanged = patchDataProxy(viteConfig)
		changed = changed || proxyChanged
	}
	viteConfig, rechartsChanged := ensureRechartsOptimizeDeps(viteConfig)
	return viteConfig, changed || rechartsChanged
}
