package assistant

import "go-fiber-starter/internal/service"

func GetAISettings(l service.Library, _ *struct{}) (*SettingsOutput, error) {
	s, e := l.Settings()
	return &SettingsOutput{"private, no-store", s}, e
}
func SaveAISettings(l service.Library, in *SaveAISettingsInput) (*SettingsOutput, error) {
	s, e := l.SaveSettings(in.Body)
	return &SettingsOutput{"private, no-store", s}, e
}
