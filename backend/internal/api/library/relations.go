package library

import "go-fiber-starter/internal/service"

func GetRelations(l service.Library, in *GetDocumentInput) (*RelationsOutput, error) {
	value, e := l.Relations(in.ID)
	return &RelationsOutput{Relations(value)}, e
}
