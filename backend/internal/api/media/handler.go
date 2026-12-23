package media

import "go-fiber-starter/internal/service"

func UploadImage(l service.Library, in *UploadImageInput) (*UploadImageOutput, error) {
	form := in.RawBody.Form
	file := in.RawBody.Data().File
	if !file.IsSet {
		return nil, service.Fail(422, "validation_failed", "请选择图片")
	}
	defer file.Close()
	if len(form.File) != 1 || len(form.Value) > 0 || len(form.File["file"]) != 1 {
		return nil, service.Fail(422, "validation_failed", "每次仅上传一张图片")
	}
	a, e := l.StoreImage(in.ID, file.ContentType, file.File)
	if e != nil {
		return nil, e
	}
	return &UploadImageOutput{AssetDTO{a.Id, a.DocumentID, "/api/images/" + a.Id.String(), a.MimeType, a.SizeBytes, a.Width, a.Height}}, nil
}
func ReadImage(l service.Library, in *ReadImageInput) (*ReadImageOutput, error) {
	a, b, e := l.ReadImage(in.ID)
	if e != nil {
		return nil, e
	}
	return &ReadImageOutput{a.MimeType, "private, no-store", "nosniff", b}, nil
}
