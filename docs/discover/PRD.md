# Product Requirements Document (PRD) — Discover Realm

## 1. Overview
**Discover Realm** is an extension to **LinGrow AI (Dragon Academy Edition)** that lets students watch authorized short-form videos aligned with their personal interests while practicing English vocabulary, listening, pronunciation, speaking, and comprehension through **English Booster**.

## 2. Target Users
- **Students:** Select personal interests, set proficiency level (`A1`–`C2`), tune the interest vs. English-learning ratio (default 70% / 30%), browse the vertical feed, save/like/report videos, and complete English Booster activities for XP.
- **Teachers:** Curate topic collections for their assigned classes and monitor student Discover progress.
- **Administrators:** Manage interest categories, review candidate/reported videos, verify short-form & permission evidence, monitor provider quotas, and view analytics.

## 3. Interest Taxonomy
- **Technology:** Artificial Intelligence, Machine Learning, Robotics, Cybersecurity, Gadgets, Space Technology
- **Programming:** Python, JavaScript, Java, Web Development, App Development, Software Engineering, Open Source
- **Science:** Physics, Biology, Chemistry, Astronomy, Space Exploration
- **Business:** Entrepreneurship, Startups, Marketing, Finance, Management
- **Other Interests:** Gaming, Sports, Cricket, Football, Movies, Music, Travel, Psychology, History, Education, Productivity, Career Development

Admins can add or deactivate categories dynamically via `/api/v1/discover/admin/interests`.
