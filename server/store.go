package main

// The data file: one JSON file on this PC, saved after every change, with a copy kept for each of the last 7 days.

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"sync"
	"time"
)

type Set struct {
	ID   string  `json:"id"`
	Sid  string  `json:"sid"`
	Wk   string  `json:"wk"`
	Ex   string  `json:"ex"`
	N    int     `json:"n"`
	Side string  `json:"side"`
	Eff  int     `json:"eff"`
	Kg   float64 `json:"kg"`
	At   int64   `json:"at"`
	Secs int     `json:"secs,omitempty"` // how long it took, when the clock was on
}
type Note struct {
	ID   string `json:"id"`
	At   int64  `json:"at"`
	Text string `json:"text"`
}
type Program struct {
	ID     string   `json:"id"`
	Name   string   `json:"name"`
	Note   string   `json:"note"`
	Days   []string `json:"days"`
	Shared bool     `json:"shared"`
	By     string   `json:"by,omitempty"`
}
type Person struct {
	ID     string    `json:"id"`
	Name   string    `json:"name"`
	Logs   []Set     `json:"logs"`
	Notes  []Note    `json:"notes"`
	Progs  []Program `json:"progs"`
	Active string    `json:"active"`
}
type Change struct {
	T    string   `json:"t"`
	ID   string   `json:"id"`
	Set  *Set     `json:"set"`
	Note *Note    `json:"note"`
	Prog *Program `json:"prog"`
}
type fileData struct {
	Version int       `json:"version"`
	People  []*Person `json:"people"`
}

type Store struct {
	mu   sync.Mutex
	dir  string
	data fileData
}

var (
	errGone   = errors.New("That person is no longer on this PC")
	idShape   = regexp.MustCompile(`^[A-Za-z0-9_-]{1,40}$`)
	maxPeople = 100
	maxSets   = 200000
)

func openStore(dir string) (*Store, error) {
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return nil, err
	}
	s := &Store{dir: dir}
	path := s.path()
	raw, err := os.ReadFile(path)
	if errors.Is(err, os.ErrNotExist) {
		s.data.Version = 1
		return s, nil
	}
	if err != nil {
		return nil, err
	}
	if json.Unmarshal(raw, &s.data) == nil {
		s.fix()
		return s, nil
	}
	// The file is damaged: put it aside, never throw it away, and use the newest good copy.
	_ = os.Rename(path, path+".damaged-"+time.Now().Format("2-Jan-2006-150405"))
	for _, b := range s.copies() {
		var d fileData
		if raw, err := os.ReadFile(b); err == nil && json.Unmarshal(raw, &d) == nil {
			s.data = d
			s.fix()
			return s, s.save()
		}
	}
	s.data = fileData{Version: 1}
	return s, nil
}

func (s *Store) path() string { return filepath.Join(s.dir, "fitbal-data.json") }

// newest first
func (s *Store) copies() []string {
	list, _ := filepath.Glob(filepath.Join(s.dir, "copies", "fitbal-*.json"))
	sort.Slice(list, func(i, j int) bool {
		a, _ := os.Stat(list[i])
		b, _ := os.Stat(list[j])
		return a != nil && b != nil && a.ModTime().After(b.ModTime())
	})
	return list
}

// lists are never null, so the phone can always read them
func (s *Store) fix() {
	kept := s.data.People[:0]
	for _, p := range s.data.People {
		if p == nil {
			continue
		}
		if p.Logs == nil {
			p.Logs = []Set{}
		}
		if p.Notes == nil {
			p.Notes = []Note{}
		}
		if p.Progs == nil {
			p.Progs = []Program{}
		}
		kept = append(kept, p)
	}
	s.data.People = kept
}

func (s *Store) save() error {
	raw, err := json.Marshal(&s.data)
	if err != nil {
		return err
	}
	if err := writeSafely(s.path(), raw); err != nil {
		return err
	}
	today := filepath.Join(s.dir, "copies", "fitbal-"+time.Now().Format("02-Jan-2006")+".json")
	if _, err := os.Stat(today); err != nil {
		if os.MkdirAll(filepath.Dir(today), 0o755) == nil && writeSafely(today, raw) == nil {
			for i, old := range s.copies() {
				if i >= 7 {
					_ = os.Remove(old)
				}
			}
		}
	}
	return nil
}

func writeSafely(path string, raw []byte) error {
	tmp := path + ".new"
	f, err := os.Create(tmp)
	if err != nil {
		return err
	}
	_, err = f.Write(raw)
	if err == nil {
		err = f.Sync()
	}
	if cerr := f.Close(); err == nil {
		err = cerr
	}
	if err != nil {
		return err
	}
	// Windows says no while another program, such as a virus scanner or a backup, has the file open. That is over in a moment.
	for try := 0; ; try++ {
		if err = os.Rename(tmp, path); err == nil || try == 40 {
			return err
		}
		time.Sleep(50 * time.Millisecond)
	}
}

func clip(t string, max int) string {
	r := []rune(strings.TrimSpace(t))
	if len(r) > max {
		r = r[:max]
	}
	return string(r)
}

func newID() string {
	b := make([]byte, 8)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

func (s *Store) find(id string) *Person {
	for _, p := range s.data.People {
		if p.ID == id {
			return p
		}
	}
	return nil
}

func (s *Store) AddPerson(name string) (*Person, error) {
	name = clip(name, 30)
	if name == "" {
		return nil, errors.New("Type a name first")
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	for _, p := range s.data.People {
		if strings.EqualFold(p.Name, name) {
			return nil, errors.New("That name is taken. Tap it in the list, or use another")
		}
	}
	if len(s.data.People) >= maxPeople {
		return nil, errors.New("This PC already has 100 people")
	}
	p := &Person{ID: newID(), Name: name, Logs: []Set{}, Notes: []Note{}, Progs: []Program{}}
	s.data.People = append(s.data.People, p)
	if err := s.save(); err != nil {
		s.data.People = s.data.People[:len(s.data.People)-1]
		return nil, err
	}
	return p, nil
}

func (s *Store) RemovePerson(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	before := s.data.People
	kept := []*Person{}
	for _, p := range before {
		if p.ID != id {
			kept = append(kept, p)
		}
	}
	if len(kept) == len(before) {
		return errGone
	}
	s.data.People = kept
	if err := s.save(); err != nil {
		s.data.People = before
		return err
	}
	return nil
}

type NameOnly struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

func (s *Store) names() []NameOnly {
	out := []NameOnly{}
	for _, p := range s.data.People {
		out = append(out, NameOnly{p.ID, p.Name})
	}
	return out
}
func (s *Store) Names() []NameOnly {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.names()
}

type View struct {
	Person
	People []NameOnly `json:"people"`
	Shared []Program  `json:"shared"`
}

// what one phone gets: its own person, everyone's name, and programs others chose to share. Never their workouts or notes.
func (s *Store) view(p *Person) ([]byte, error) {
	v := View{Person: *p, People: s.names(), Shared: []Program{}}
	for _, o := range s.data.People {
		if o.ID == p.ID {
			continue
		}
		for _, g := range o.Progs {
			if g.Shared {
				g.By = o.Name
				v.Shared = append(v.Shared, g)
			}
		}
	}
	return json.Marshal(v)
}

func (s *Store) View(id string) ([]byte, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	p := s.find(id)
	if p == nil {
		return nil, errGone
	}
	return s.view(p)
}

// Changes that make no sense are skipped, so one bad change can never block a phone. Sending one twice is harmless.
func (s *Store) Apply(id string, changes []Change) ([]byte, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	p := s.find(id)
	if p == nil {
		return nil, errGone
	}
	before := *p
	p.Logs = append([]Set{}, p.Logs...)
	p.Notes = append([]Note{}, p.Notes...)
	p.Progs = append([]Program{}, p.Progs...)
	now := time.Now().UnixMilli()
	for _, c := range changes {
		switch c.T {
		case "set.add":
			x := c.Set
			if x == nil || !idShape.MatchString(x.ID) || !idShape.MatchString(x.Sid) || !idShape.MatchString(x.Ex) || (x.Wk != "" && !idShape.MatchString(x.Wk)) ||
				x.N < 1 || x.N > 200000 || x.Eff < 1 || x.Eff > 10 || x.Kg < 0 || x.Kg > 1000 || x.At <= 0 || len(p.Logs) >= maxSets {
				continue
			}
			if x.Side != "L" && x.Side != "R" {
				x.Side = "B"
			}
			if x.Secs < 0 || x.Secs > 86400 {
				x.Secs = 0
			}
			if x.At > now { // a phone with a fast clock
				x.At = now
			}
			p.Logs = append(without(p.Logs, func(o Set) bool { return o.ID == x.ID }), *x)
		case "set.del":
			p.Logs = without(p.Logs, func(o Set) bool { return o.ID == c.ID })
		case "session.del":
			p.Logs = without(p.Logs, func(o Set) bool { return o.Sid == c.ID })
		case "note.add":
			if c.Note == nil || !idShape.MatchString(c.Note.ID) || clip(c.Note.Text, 2000) == "" || len(p.Notes) >= 5000 {
				continue
			}
			n := *c.Note
			n.Text = clip(n.Text, 2000)
			p.Notes = append([]Note{n}, without(p.Notes, func(o Note) bool { return o.ID == n.ID })...)
		case "note.del":
			p.Notes = without(p.Notes, func(o Note) bool { return o.ID == c.ID })
		case "prog.save":
			if c.Prog == nil || !idShape.MatchString(c.Prog.ID) || len(c.Prog.Days) != 7 {
				continue
			}
			g := *c.Prog
			g.Name, g.Note, g.By = clip(g.Name, 60), clip(g.Note, 300), ""
			if g.Name == "" {
				g.Name = "My program"
			}
			ok := true
			for _, d := range g.Days {
				ok = ok && (d == "" || idShape.MatchString(d))
			}
			if !ok {
				continue
			}
			found := false
			for i := range p.Progs {
				if p.Progs[i].ID == g.ID {
					p.Progs[i], found = g, true
				}
			}
			if !found && len(p.Progs) < 200 {
				p.Progs = append(p.Progs, g)
			}
		case "prog.del":
			p.Progs = without(p.Progs, func(o Program) bool { return o.ID == c.ID })
			if p.Active == c.ID {
				p.Active = ""
			}
		case "prog.use":
			if idShape.MatchString(c.ID) {
				p.Active = c.ID
			}
		}
	}
	if err := s.save(); err != nil {
		*p = before
		return nil, err
	}
	return s.view(p)
}

func without[T any](list []T, drop func(T) bool) []T {
	out := make([]T, 0, len(list)+1)
	for _, x := range list {
		if !drop(x) {
			out = append(out, x)
		}
	}
	return out
}

type Summary struct {
	ID   string `json:"id"`
	Name string `json:"name"`
	Sets int    `json:"sets"`
	Last int64  `json:"last"`
}

func (s *Store) Summaries() []Summary {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := []Summary{}
	for _, p := range s.data.People {
		x := Summary{ID: p.ID, Name: p.Name, Sets: len(p.Logs)}
		for _, l := range p.Logs {
			if l.At > x.Last {
				x.Last = l.At
			}
		}
		out = append(out, x)
	}
	return out
}
