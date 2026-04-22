const { Team, TeamMember, User } = require('../models');

exports.createTeam = async (req, res, next) => {
  try {
    const { name, description } = req.body;
    const team = await Team.create({ name, description, owner_id: req.user.id });
    await TeamMember.create({ team_id: team.id, user_id: req.user.id, role: 'owner' });

    res.status(201).json({ success: true, data: team });
  } catch (err) {
    next(err);
  }
};

exports.getMyTeams = async (req, res, next) => {
  try {
    const memberships = await TeamMember.findAll({
      where: { user_id: req.user.id },
      include: [{ model: Team, as: 'team', where: { is_active: true } }],
    });

    const teams = memberships.map((m) => ({ ...m.team.toJSON(), my_role: m.role }));
    res.json({ success: true, data: teams });
  } catch (err) {
    next(err);
  }
};

exports.getTeam = async (req, res, next) => {
  try {
    const team = await Team.findOne({
      where: { id: req.params.id, is_active: true },
      include: [
        { model: User, as: 'owner', attributes: ['id', 'username', 'full_name', 'avatar_url'] },
        {
          model: TeamMember,
          as: 'teamMembers',
          include: [{ model: User, as: 'user', attributes: ['id', 'username', 'full_name', 'avatar_url'] }],
        },
      ],
    });
    if (!team) return res.status(404).json({ success: false, error: 'Team not found' });
    res.json({ success: true, data: team });
  } catch (err) {
    next(err);
  }
};

exports.updateTeam = async (req, res, next) => {
  try {
    const team = await Team.findOne({ where: { id: req.params.id, is_active: true } });
    if (!team) return res.status(404).json({ success: false, error: 'Team not found' });

    const { name, description } = req.body;
    await team.update({ name, description });
    res.json({ success: true, data: team });
  } catch (err) {
    next(err);
  }
};

exports.deleteTeam = async (req, res, next) => {
  try {
    const team = await Team.findOne({ where: { id: req.params.id, is_active: true } });
    if (!team) return res.status(404).json({ success: false, error: 'Team not found' });

    await team.update({ is_active: false });
    res.json({ success: true, data: { message: 'Team deleted' } });
  } catch (err) {
    next(err);
  }
};

exports.addMember = async (req, res, next) => {
  try {
    const { user_id, role = 'member' } = req.body;
    const teamId = req.params.id;

    const targetUser = await User.findOne({ where: { id: user_id, is_active: true } });
    if (!targetUser) return res.status(404).json({ success: false, error: 'User not found' });

    const existing = await TeamMember.findOne({ where: { team_id: teamId, user_id } });
    if (existing) return res.status(409).json({ success: false, error: 'User is already a team member' });

    const member = await TeamMember.create({ team_id: teamId, user_id, role });
    res.status(201).json({ success: true, data: member });
  } catch (err) {
    next(err);
  }
};

exports.removeMember = async (req, res, next) => {
  try {
    const { id: teamId, userId } = req.params;

    // Cannot remove the owner
    const team = await Team.findByPk(teamId);
    if (team.owner_id === userId) {
      return res.status(400).json({ success: false, error: 'Cannot remove the team owner' });
    }

    const deleted = await TeamMember.destroy({ where: { team_id: teamId, user_id: userId } });
    if (!deleted) return res.status(404).json({ success: false, error: 'Member not found' });

    res.json({ success: true, data: { message: 'Member removed' } });
  } catch (err) {
    next(err);
  }
};

exports.getMembers = async (req, res, next) => {
  try {
    const members = await TeamMember.findAll({
      where: { team_id: req.params.id },
      include: [{ model: User, as: 'user', attributes: ['id', 'username', 'full_name', 'avatar_url'] }],
      order: [['joined_at', 'ASC']],
    });
    res.json({ success: true, data: members });
  } catch (err) {
    next(err);
  }
};

exports.updateMemberRole = async (req, res, next) => {
  try {
    const { id: teamId, userId } = req.params;
    const { role } = req.body;

    const member = await TeamMember.findOne({ where: { team_id: teamId, user_id: userId } });
    if (!member) return res.status(404).json({ success: false, error: 'Member not found' });

    await member.update({ role });
    res.json({ success: true, data: member });
  } catch (err) {
    next(err);
  }
};
