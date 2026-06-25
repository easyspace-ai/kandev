package handlers

import (
	designmodels "github.com/kandev/kandev/internal/design/models"
	"github.com/kandev/kandev/internal/design/service"
)

type projectResponse struct {
	*designmodels.Project
	PreviewURL string `json:"preview_url"`
}

func projectWithPreview(p *designmodels.Project) projectResponse {
	if p == nil {
		return projectResponse{}
	}
	return projectResponse{
		Project:    p,
		PreviewURL: p.PreviewURL(),
	}
}

func syncProjectDevStatus(svc *service.Service, p *designmodels.Project) {
	if p == nil || svc == nil {
		return
	}
	st := svc.DevServerStatus(p.ID)
	switch {
	case st.Healthy:
		p.Status = projectStatusRunning
		p.StatusMessage = ""
		if st.Port > 0 {
			p.PreviewPort = st.Port
		}
	case st.Starting:
		p.Status = "creating"
		if st.ExitErr != "" {
			p.StatusMessage = st.ExitErr
		}
	case st.Running && st.ExitErr != "":
		p.Status = projectStatusIdle
		p.StatusMessage = st.ExitErr
	case p.Status == projectStatusRunning:
		p.Status = projectStatusIdle
	}
}
