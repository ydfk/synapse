package library

import (
	"github.com/google/uuid"
	"go-fiber-starter/internal/api/common"
	k "go-fiber-starter/internal/model/knowledge"
	"go-fiber-starter/internal/service"
)

func folderDTO(f k.Folder) FolderDTO {
	return FolderDTO{common.Stamp{ID: f.Id, CreatedAt: f.CreatedAt.UTC(), UpdatedAt: f.UpdatedAt.UTC()}, VersionedFolder{FolderInput{f.ParentID, f.Name, f.Position}, f.Version}}
}
func GetTree(l service.Library, _ *struct{}) (*GetTreeOutput, error) {
	folders, docs, e := l.Tree()
	out := &GetTreeOutput{}
	out.Body.Documents = docs
	out.Body.Folders = []FolderDTO{}
	for _, f := range folders {
		out.Body.Folders = append(out.Body.Folders, folderDTO(f))
	}
	return out, e
}
func saveFolder(l service.Library, id uuid.UUID, v int64, in FolderInput) (*FolderOutput, error) {
	f, e := l.WriteFolder(id, v, service.FolderWrite{ParentID: in.ParentID, Name: in.Name, Position: in.Position})
	return &FolderOutput{folderDTO(f)}, e
}
func CreateFolder(l service.Library, in *CreateFolderInput) (*FolderOutput, error) {
	return saveFolder(l, uuid.Nil, 0, in.Body)
}
func ReplaceFolder(l service.Library, in *ReplaceFolderInput) (*FolderOutput, error) {
	if in.ID == uuid.Nil {
		return nil, service.Fail(404, "not_found", "目录不存在")
	}
	return saveFolder(l, in.ID, in.Body.Version, in.Body.FolderInput)
}
func DeleteFolder(l service.Library, in *DeleteInput) (*struct{}, error) {
	return nil, l.DeleteFolder(in.ID, in.Version)
}
func ListTags(l service.Library, _ *struct{}) (*ListTagsOutput, error) {
	tags, e := l.Tags()
	out := &ListTagsOutput{}
	out.Body.Items = []common.TagDTO{}
	for _, tag := range tags {
		out.Body.Items = append(out.Body.Items, common.TagDTO{ID: tag.Id, Name: tag.Name})
	}
	return out, e
}
