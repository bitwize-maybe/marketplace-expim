vim.filetype.add({
  extension = {
    pu = "plantuml",
    uml = "plantuml",
    puml = "plantuml",
    iuml = "plantuml",
    plantuml = "plantuml",
  },
})

vim.api.nvim_create_autocmd("FileType", {
  group = vim.api.nvim_create_augroup("PracticumPlantUML", { clear = true }),
  pattern = "plantuml",
  callback = function()
    vim.bo.expandtab = true
    vim.bo.tabstop = 2
    vim.bo.softtabstop = 2
    vim.bo.shiftwidth = 2
  end,
})
