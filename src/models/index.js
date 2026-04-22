const User = require('./User');
const Team = require('./Team');
const TeamMember = require('./TeamMember');
const Project = require('./Project');
const Task = require('./Task');
const Comment = require('./Comment');
const Attachment = require('./Attachment');

// User <-> Team (owner)
Team.belongsTo(User, { foreignKey: 'owner_id', as: 'owner' });
User.hasMany(Team, { foreignKey: 'owner_id', as: 'ownedTeams' });

// Team <-> User through TeamMember
Team.belongsToMany(User, { through: TeamMember, foreignKey: 'team_id', as: 'members' });
User.belongsToMany(Team, { through: TeamMember, foreignKey: 'user_id', as: 'teams' });
TeamMember.belongsTo(Team, { foreignKey: 'team_id', as: 'team' });
TeamMember.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
Team.hasMany(TeamMember, { foreignKey: 'team_id', as: 'teamMembers' });
User.hasMany(TeamMember, { foreignKey: 'user_id', as: 'memberships' });

// Team -> Project
Team.hasMany(Project, { foreignKey: 'team_id', as: 'projects' });
Project.belongsTo(Team, { foreignKey: 'team_id', as: 'team' });

// Project -> Task
Project.hasMany(Task, { foreignKey: 'project_id', as: 'tasks' });
Task.belongsTo(Project, { foreignKey: 'project_id', as: 'project' });

// User -> Task (creator)
User.hasMany(Task, { foreignKey: 'creator_id', as: 'createdTasks' });
Task.belongsTo(User, { foreignKey: 'creator_id', as: 'creator' });

// User -> Task (assignee)
User.hasMany(Task, { foreignKey: 'assignee_id', as: 'assignedTasks' });
Task.belongsTo(User, { foreignKey: 'assignee_id', as: 'assignee' });

// Task -> Comment
Task.hasMany(Comment, { foreignKey: 'task_id', as: 'comments' });
Comment.belongsTo(Task, { foreignKey: 'task_id', as: 'task' });

// User -> Comment (author)
User.hasMany(Comment, { foreignKey: 'author_id', as: 'comments' });
Comment.belongsTo(User, { foreignKey: 'author_id', as: 'author' });

// Task -> Attachment
Task.hasMany(Attachment, { foreignKey: 'task_id', as: 'attachments' });
Attachment.belongsTo(Task, { foreignKey: 'task_id', as: 'task' });

// User -> Attachment (uploader)
User.hasMany(Attachment, { foreignKey: 'uploader_id', as: 'uploadedFiles' });
Attachment.belongsTo(User, { foreignKey: 'uploader_id', as: 'uploader' });

module.exports = { User, Team, TeamMember, Project, Task, Comment, Attachment };
