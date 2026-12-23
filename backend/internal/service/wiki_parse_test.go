package service

import "testing"

func TestParseWiki(t *testing.T) {
	out := ParseWiki("# [[ 中文 ]] [[中文]]\r\n\r\n> [[Vue]] [[vue]]\r\n\r\n\\[[忽略]] \\\\[[Go]] `[[代码]]` [[[链接]]](url) ![[[图片]]](url)\r\n\r\n    [[代码块]]\r\n\r\n[[id:00000000-0000-4000-8000-000000000ABC]] [[未完成\r\n跨行]]\r\n\r\n<div>[[HTML]]</div>")
	if len(out) != 4 || out[0].Key != "中文" || out[1].Label != "Vue" || out[2].Key != "go" || out[3].Key != "00000000-0000-4000-8000-000000000abc" {
		t.Fatal(out)
	}
}
