package service

import (
	"encoding/json"
	"github.com/google/uuid"
	"io"
	"strings"
	"unicode/utf8"
)

type Topic struct {
	Title  string `json:"title"`
	Reason string `json:"reason"`
}
type Generated struct {
	Items   []Topic
	Content string
	Title   string
}

func parseGeneration(raw []byte, action, source string) (Generated, error) {
	var out Generated
	bad := providerError(nil)
	var response struct {
		Choices []struct {
			Message struct {
				Content string
				Refusal string
			}
			Finish string `json:"finish_reason"`
		}
		Error json.RawMessage
	}
	if len(raw) > providerBudget || !utf8.Valid(raw) || json.Unmarshal(raw, &response) != nil || len(response.Choices) == 0 || response.Error != nil {
		return out, bad
	}
	choice := response.Choices[0]
	content := strings.TrimSpace(choice.Message.Content)
	if choice.Message.Refusal != "" || choice.Finish != "" && choice.Finish != "stop" || content == "" || len(content) > 128<<10 {
		return out, bad
	}
	if action != "recommend" {
		if action == "distill" && (len(content) > 64<<10 || strings.HasPrefix(content, "```") && strings.HasSuffix(content, "```")) {
			return out, bad
		}
		out.Content = content
		return out, nil
	}
	var topics struct {
		Items []Topic `json:"items"`
	}
	decoder := json.NewDecoder(strings.NewReader(content))
	decoder.DisallowUnknownFields()
	if decoder.Decode(&topics) != nil || decoder.Decode(new(any)) != io.EOF || len(topics.Items) < 3 || len(topics.Items) > 5 {
		return out, bad
	}
	seen := map[string]bool{strings.ToLower(source): true}
	for _, item := range topics.Items {
		title, e := cleanName(item.Title, 160)
		key := strings.ToLower(title)
		reason := strings.TrimSpace(item.Reason)
		if e != nil || seen[key] || reason == "" || utf8.RuneCountInString(reason) > 240 {
			return out, bad
		}
		seen[key] = true
		out.Items = append(out.Items, Topic{title, reason})
	}
	return out, nil
}
func (c AIClient) Generate(l Library, id uuid.UUID, version int64, action, title string, turn uuid.UUID) (Generated, error) {
	var empty Generated
	doc, e := l.Source(id, version)
	if e != nil {
		return empty, e
	}
	var pair [2]string
	if action == "distill" {
		turns, _, e := l.Turns(id, 1, 1, &turn)
		if e != nil {
			return empty, e
		}
		pair = [2]string{turns[0].Question.Content, turns[0].Answer.Content}
	}
	if action == "draft" {
		title, e = cleanName(title, 160)
		if e != nil {
			return empty, e
		}
	}
	messages, e := GeneratePrompt(doc, action, title, pair)
	if e != nil {
		return empty, e
	}
	g, e := c.Start(l.DB.Statement.Context, l, messages, false)
	if e != nil {
		return empty, e
	}
	defer g.Close()
	raw, e := io.ReadAll(io.LimitReader(g.Body, providerBudget+1))
	if e != nil {
		return empty, providerError(e)
	}
	out, e := parseGeneration(raw, action, doc.Title)
	out.Title = title
	return out, e
}
